// https://googleapis.github.io/js-genai/main/modules.html
import { createPartFromUri } from "@google/genai";
import fs from "fs/promises";
import path from "path";
import { Job } from "bullmq";
import { ExaminationJobData } from "../../queue/workers";
import { examinations, orders, artifacts } from "../../db/schema";
import { db } from "../../db";
import { eq } from "drizzle-orm";
import { type OrderWithDocuments } from "../../routes/schema";
import {
  refinanceOrderReportSchema,
  refinanceOrderReportFormatKey,
} from "./format";
import { z } from "zod";
import { config } from "../../app/config";
import { ai } from "./ai";
import { uploadToGemini } from "./uploadToGemini";
import { stateGuidelines } from "./stateGuidelines";

const refinanceOrderPrefix = `Assume the role of expert title examiner.
The ultimate goal is to review key documents in the process of approving a refinance order on a property.
You will be provided with a new order document, and a property search report which contains a deed. Scrutinize the documents below and then follow the instructions very carefully. Exactness is critical.`;

export type RefinanceOrder = z.infer<typeof refinanceOrderReportSchema>;

export async function refinanceOrder(
  job: Job<ExaminationJobData>,
): Promise<z.infer<typeof refinanceOrderReportSchema>> {
  const model = "gemini-2.0-flash";
  const modelConfig = {
    temperature: 1.0,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192,
  };
  const { examinationId } = job.data;

  // Fetch the examination associated with the job
  const examination = await db.query.examinations.findFirst({
    where: eq(examinations.id, examinationId),
    with: {
      order: {
        with: {
          documents: true,
        },
      },
    },
  });

  if (!examination) {
    throw new Error(`Examination with ID ${examinationId} not found`);
  }

  if (!examination.order?.documents?.length) {
    throw new Error(`No documents found for examination ${examinationId}`);
  }

  const filePaths = examination.order.documents
    .map((doc) => doc.storagePath)
    .filter((path) => Boolean(path));

  if (filePaths.length === 0) {
    throw new Error(
      `No valid document file paths found for examination ${examinationId}`,
    );
  }

  const files = await Promise.all(
    filePaths.map((filePath) => uploadToGemini(filePath)),
  );
  job.log(`${filePaths.length} files uploaded successfully.`);
  const fileParts = files.map((f) => createPartFromUri(f.uri, f.mimeType));
  const fileCache = await ai.caches.create({
    model,
    config: {
      contents: [refinanceOrderPrefix, ...fileParts],
      displayName: "Property-related documents",
      ttl: "300s",
    },
  });
  if (!fileCache.name) {
    throw new Error("Cache creation failed: missing cache name");
  }

  const orderContext = await getOrderContext(examination.order, fileCache.name);
  const orderName = examination.order.name || orderContext.name || "";
  const orderState = examination.order.location || orderContext.location || "";

  // If any fields were generated, update the order in the database
  if (orderContext.name || orderContext.description || orderContext.location) {
    const updateData: Partial<typeof orders.$inferSelect> = {};

    if (orderContext.name) {
      updateData.name = orderContext.name.slice(0, 255);
    }
    if (orderContext.description) {
      updateData.description = orderContext.description.slice(0, 255);
    }
    if (orderContext.location) {
      updateData.location = orderContext.location.slice(0, 127);
    }

    await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, examination.orderId));
  }

  // Find matching state guidelines
  const stateGuidelinesText =
    stateGuidelines.find((g) => g.state.includes(orderState))?.guidelines || "";

  const searchDate = new Date().toISOString().split("T")[0]; // Today's date in YYYY-MM-DD format

  const promptPrefix = `You are analyzing property documents for a refinance order. You have been provided with three key documents:
1. A new order document
2. A property search report
3. A deed document (contained within the property search report)

Pay close attention to which document you are extracting information from, as each prompt will specify which document(s) to reference. You MUST return ONLY valid JSON that exactly matches the specified format below. Do not include any explanatory text, markdown formatting, or additional content outside the JSON structure.
The response must be parseable JSON that strictly adheres to the format shown.`;

  const prompts = [
    {
      key: "names",
      prompt: `Extract the following names:

{
    "order": "Value from the 'BUYERS:' field in the new order document",
    "report": "Value from the 'Borrower/Owner Name(s):' field on the first page of the search report",
    "deed": "Recipient name(s) from the current deed document, making sure that no other information is present. This should be the recipient of the deed from a grantor."
    "analysis": {
        "result": "Matching | Discrepancy",
        "reason": "Based on the above information, determine if the names match or if there is a discrepancy and provide the reason for the discrepancy if there is one. You should consider names to match if they are not misspelled. You should also flag if additional names are present. For example, 'John Doe' DOES NOT match 'John Doe and Julia Doe'. Return either 'Matching' or 'Discrepancy', along with a reason for the discrepancy"
    }
}`,
    },
    {
      key: "addresses",
      prompt: `Extract the address from the following three documents: order document, property search report, and deed.

{
  "order": string,
  "report": string,
  "deed": string,
  "analysis": {
      "result": "Matching | Discrepancy",
      "reason": "Based on the above information, determine if the addresses match or if there is a discrepancy. Provide the reason for the discrepancy if there is one. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy"
  }
}

The "order" address comes from the "PROPERTY ADDRESS" field in the new order document.
The "report" address comes from the "Address:" field on the first page of the search report.
The "deed" address comes from the deed document in the search report. Return "Unable to find deed" if absent.
The "analysis" field should be either "Matching" or "Discrepancy" with a reason.

You will need to extract the most recent deed data only, not the deed history.`,
    },
    {
      key: "counties",
      prompt: `Extract the following counties:

{
    "order": "Value within the parenthesis behind the address on the "PROPERTY ADDRESS:" line. You should not include the parenthesis.",
    "report": "Value from the "County:" field on the first page of the search report.",
    "deed": "County for the land shown in the current deed document."
    "analysis": {
        "result": "Matching | Discrepancy",
        "reason": "Based on the above information, determine if the counties match, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any differences in spelling should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy"
    }
}`,
    },
    {
      key: "legal_description",
      prompt: `Extract the following legal description information which is located in just the search report document:

{
    "report": "The description of the exact boundaries of the property from the "LEGAL DESCRIPTIONS" section of the search report. We only want the description of the land, and not the first and last lines that get listed in that section.",
    "deed": "The legal description of the property specified in the deed. The legal description is typically the lot, size of the lot and where it was recorded. There can be multiple lots associated with a property, so also identify if there are multiple legal descriptions."
    "analysis": {
        "result": "Matching | Discrepancy",
        "reason": "Based on the above information, determine if the legal descriptions match, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any other differences should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy"
    }
}`,
    },
    {
      key: "current_deed",
      prompt: `Extract the following current deed information which is located in just the search report document. If any information cannot be read or located, please flag that:

{
    "deed_history": {
        "recipient": "The names(s) listed under the "CURRENT DEED INFORMATION" section on the line labeled "Title Vested In:"."
        "grantor": "The grantor(s) listed under the "CURRENT DEED INFORMATION" section on the line labeled "Grantor(s):"."
        "date": "The date listed under the "CURRENT DEED INFORMATION" section on the line labeled "Date:"."
        "book_page": "The book & page numbers listed under the "CURRENT DEED INFORMATION" section on the line labeled "Book/Page:"."
    }
    "deed": {
        "recipient": Recipient name(s) from the current deed document, making sure that no other information is present. This should be the recipient of the deed from a grantor."
        "grantor": "The grantor of the deed, which is typically a company."
        "date": "The date the deed was signed. This is typically located down near the signature. It should contain a month, day and year."
        "book_page": "The book and page number where the deed record is located. The book and page numbers on the deed are typically located on the left, right or top border of the document. They will start with "B" and "P" or "Book" and "Page"."
    }
    "analysis": {
        "result": "Matching | Discrepancy",
        "reason": "Based on the above information, determine if the current deed information matches, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any other differences should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy"
    }
}`,
    },
    {
      key: "judgements",
      prompt: `Analyze the 'JUDGMENTS, LIENS, LIS PENDENS Etc' section of the provided property search report. Use ${searchDate} as the search date for all calculations.

For each listed item (judgment, state tax lien, federal tax lien, ucc financing statement, notice of commencement unreleased mortgage, and lis pendens), calculate the difference in years (or months, as appropriate) between its recording/maturity date and the search date. Use the following validity periods for the state of ${orderState}:

${stateGuidelinesText || `Use your best judgement to determine the validity periods for ${orderState}`}

For each item, follow these steps:

1. Calculate the difference between the record/maturity date and the search date.
2. Based on the validity periods above, determine if the item is within its initial validity period. If not, determine if it falls within the renewal window.
3. If the item is not within the initial window, determine if it's within the renewal window.

{
    "analysis": {
        "result": "No Conflicts | Conflicts Found",
        "reason": "Based on the provided guidelines return either "No judgement conflicts" or your analysis. If all judgments listed are outside of the windows specified in the provided guidelines, then you should only return the text "No judgment conflicts". For any item between its initial validity window and its renewal limit, the value should include "... could be renewed up to a [respective renewal window] year validity limit...". If any item is within its initial validity period then that item is considered problematic and the value should include "...is within its [respective validity period]...""
    }
}`,
    },
  ];

  const promptSuffix = `CRITICAL: The response MUST be valid JSON that exactly matches the schema shown above. Any deviation from the exact format, including:
- Additional or missing fields
- Incorrect field names
- Incorrect field types (e.g. for missing string values, do not use null.. use "N/A")
- Extra text outside of the JSON structure

will cause the analysis to fail. Double-check that your response is parseable JSON and contains all required fields in the exact format specified.`;
  const promises = prompts.map(({ prompt }) =>
    ai.models.generateContent({
      model,
      config: {
        ...modelConfig,
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `${promptPrefix}\n\n${prompt}\n\n${promptSuffix}`,
    }),
  );

  const responses = await Promise.all(promises);

  await ai.caches.delete({
    name: fileCache.name,
  });

  await Promise.all(files.map((file) => ai.files.delete({ name: file.name })));

  // Parse and validate each response
  const parsedResponses = responses.map((response) => {
    const text = response.text ?? "{}";
    try {
      return JSON.parse(text);
    } catch (e) {
      console.error("Failed to parse response:", text);
      throw new Error("Failed to parse response as JSON");
    }
  });

  // Assemble the parsed responses into a single object
  const parsedResult = Object.fromEntries(
    prompts.map(({ key }, index) => [key, parsedResponses[index]]),
  );

  // Add metadata to the result
  parsedResult.meta = {
    title: orderName,
    location: examination.order.location || orderContext.location || "",
  };

  // Create the final result by mapping the parsed responses to their corresponding schema keys
  const result = refinanceOrderReportSchema.parse(parsedResult);

  // Predict a good name for the order report file
  const artifactName = `${orderName.substring(0, 200)} QC Report.json`;

  // Store the result as an artifact
  const resultJson = JSON.stringify(result, null, 2);
  const artifactPath = path.join(
    config.artifactStore,
    examinationId.toString(),
    artifactName,
  );

  // Ensure the directory exists
  await fs.mkdir(path.dirname(artifactPath), { recursive: true });
  await fs.writeFile(artifactPath, resultJson);

  // Create the artifact record
  await db.insert(artifacts).values({
    examinationId,
    path: artifactPath,
    formatKey: refinanceOrderReportFormatKey,
  });

  return result;
}

async function getOrderContext(
  order: z.infer<typeof OrderWithDocuments>,
  fileCacheName: string,
): Promise<{ name?: string; description?: string; location?: string }> {
  const model = "gemini-2.0-flash";
  const modelConfig = {
    temperature: 1.0,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192,
  };

  const promises = [];

  const documentFileNames = order.documents
    .map((doc) => `  - ${doc.filename}`)
    .join("\n");

  // Get name if not present
  if (!order.name) {
    promises.push(
      ai.models.generateContent({
        model,
        config: {
          ...modelConfig,
          cachedContent: fileCacheName,
          responseMimeType: "text/plain",
        },
        contents: `Review the provided documents and extract a concise name for this order.

Here are the document names:
${documentFileNames}

If there is a common ID present in the document filenames (typically the first 10 or so letters and numbers in the file names, use that as a prefix in the name (e.g. MBT123456).

The rest of the name can have a very concise portion of the property
owner's name, e.g. A. Jones.

Keep in mind that the name is intended to be useful for the examiners who are determining if this refinance order is valid.

Output ONLY the name as plain text. Do not include any explanation, formatting, or extra text.`,
      }),
    );
  } else {
    promises.push(Promise.resolve(undefined));
  }

  // Get description if not present
  if (!order.description) {
    promises.push(
      ai.models.generateContent({
        model,
        config: {
          ...modelConfig,
          cachedContent: fileCacheName,
          responseMimeType: "text/plain",
        },
        contents: `Review the provided documents and create a brief description of this order. Focus on the type of transaction and key property details.

The description should be a single sentence that describes the order in under 255 characters.

Keep in mind that the description is intended to be useful in a table of orders accessed by the examiners who are determining if these refinance orders are valid.

Output ONLY the description as plain text. Do not include any explanation, formatting, or extra text.`,
      }),
    );
  } else {
    promises.push(Promise.resolve(undefined));
  }

  // Get location if not present
  if (!order.location) {
    promises.push(
      ai.models.generateContent({
        model,
        config: {
          ...modelConfig,
          cachedContent: fileCacheName,
          responseMimeType: "text/plain",
        },
        contents: `Review the order document only (not the property search report) and extract the state portion of the property address. This should be the state abbreviation, like "FL" or "CA".

Output ONLY the state abbreviation as plain text. Do not include any explanation, formatting, or extra text.`,
      }),
    );
  } else {
    promises.push(Promise.resolve(undefined));
  }

  // Execute all promises and combine results
  const responses = await Promise.all(promises);
  const results = responses.map((response) => response?.text?.trim() ?? "");

  return {
    name: results[0],
    description: results[1],
    location: results[2],
  };
}

import "dotenv/config";
// https://googleapis.github.io/js-genai/main/modules.html
import { GoogleGenAI, Type, createPartFromUri } from "@google/genai";
import fs from "fs/promises";
import path from "path";
import { lookup as mimeLookup } from "mime-types";
import { createHash } from "crypto";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function uploadToGemini(
  filePath: string,
): Promise<{ name: string; uri: string; mimeType: string }> {
  const fileName = path.basename(filePath);
  const buffer = await fs.readFile(filePath);
  const mimeType = mimeLookup(fileName) || "application/octet-stream";
  const sha256Hash = createHash("sha256").update(buffer).digest("hex");
  const sha256HashB64 = Buffer.from(sha256Hash, "utf8").toString("base64");
  console.log({ filePath, sha256Hash, sha256HashB64 });

  // Check to see if the file already exists
  const fileList = await ai.files.list({
    config: {
      pageSize: 100,
    },
  });
  for await (const file of fileList) {
    // console.log(file);
    if (file.sha256Hash === sha256HashB64) {
      console.log(
        `File ${fileName} already exists with SHA256 hash ${sha256HashB64}.`,
      );
      if (file.uri && file.name) {
        console.log(`File ${fileName} already exists, skipping upload.`);
        return { name: file.name, uri: file.uri, mimeType };
      }
    }
  }

  console.log(`File ${fileName} does not exist, uploading...`);
  const file = await ai.files.upload({
    file: new globalThis.Blob([buffer], { type: mimeType }),
    config: { mimeType: mimeType as string },
  });

  if (!file.uri) {
    throw new Error(`Upload failed: missing URI for file ${fileName}`);
  }
  if (!file.name) {
    throw new Error(`Upload failed: missing name for file ${fileName}`);
  }

  return { name: file.name, uri: file.uri, mimeType };
}

export async function runDocumentAnalysis(filePaths: string[]) {
  const model = "gemini-2.0-flash";
  const modelConfig = {
    temperature: 1.0,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192,
  };
  console.log(`Uploading ${filePaths.length} files...`);
  const files = await Promise.all(
    filePaths.map((filePath) => uploadToGemini(filePath)),
  );
  console.log("Files uploaded successfully.");
  console.log("Files:", files);
  console.log("Creating cache...");
  const fileParts = files.map((f) => createPartFromUri(f.uri, f.mimeType));
  const fileCache = await ai.caches.create({
    model,
    config: {
      contents: fileParts,
      displayName: "Property-related documents",
      ttl: "300s",
    },
  });
  if (!fileCache.name) {
    throw new Error("Cache creation failed: missing cache name");
  }
  console.log("Cache created successfully.");

  console.log("Running document analysis...");
  const promises = [];

  // Get state guidelines and search date from the first file
  const state = "Florida"; // Default state, should be extracted from the document
  const stateGuidelines = `
    - Judgments are valid for 10 years.
    - State Tax Liens are valid for 10 years.
    - Federal Tax Liens are valid for 10 years.
    - UCC Financing Statements are valid for 5 years.
    - Mechanics Lien is valid for 1 year.
    - Mortgages are valid for 20 years from maturity date.
    - Notice of Commencements are valid for 1 year.
    - Lis Pendens are valid for 1 year.
  `;
  const searchDate = new Date().toISOString().split("T")[0]; // Today's date in YYYY-MM-DD format

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        ...modelConfig,
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `You will be provided with a new order document, and a property search report which contains a deed.

Please extract the following names and return them in a JSON format. The JSON should have a key of 'names' and be a JSON object containing the 'order', 'report' 'deed', and 'analysis' values. Here is the desired format:

{
    "names": {
        "order": "Value from the "BUYERS:" field in the new order document",
        "report": "Value from the "Borrower/Owner Name(s):" field on the first page of the search report",
        "deed": "Recipient name(s) from the current deed document, making sure that no other information is present. This should be the recipient of the deed from a grantor."
        "analysis": "Based on the above information, determine if the names match or if there is a discrepancy and provide the reason for the discrepancy if there is one. You should consider names to match if they are not misspelled. You should also flag if additional names are present. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy",
    }
}

Return only the JSON. Do not include any additional text.`,
    }),
  );

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `Extract the address from the following three documents: order document, property search report, and deed.

Return only this JSON structure:

{
  "addresses": {
    "order": string,
    "report": string,
    "deed": string,
    "analysis": string
  }
}

The "order" address comes from the "PROPERTY ADDRESS" field in the new order document.
The "report" address comes from the "Address:" field on the first page of the search report.
The "deed" address comes from the deed document in the search report. Return "Unable to find deed" if absent.
The "analysis" field should be either "Matching" or "Discrepancy" with a reason.

You will need to extract the most recent deed data only, not the deed history.

Do not include any explanation or extra text. Output only valid JSON.`,
    }),
  );

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `You will be provided with a new order document, and a property search report which contains a deed.

Please extract the following counties and return them in a JSON format. The JSON should have a key of 'counties' and be a JSON object containing the 'order', 'report', 'deed', and 'analysis' values. Here is the desired format:

{
    "counties": {
        "order": "Value within the parenthesis behind the address on the "PROPERTY ADDRESS:" line. You should not include the parenthesis.",
        "report": "Value from the "County:" field on the first page of the search report.",
        "deed": "County for the land shown in the current deed document."
        "analysis": "Based on the above information, determine if the counties match, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any differences in spelling should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy",
    }
}

Return only the JSON. Do not include any additional text.`,
    }),
  );

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `You will be provided with a new order document, and a property search report, which contains a deed.

Please extract the following legal description information which is located in just the search report document, and return them in a JSON format.
The JSON should have a key of 'legal_description' and be a JSON object containing the 'report', 'deed', and 'analysis' values. Here is the desired format:

{
    "legal_description": {
        "report": "The description of the exact boundaries of the property from the "LEGAL DESCRIPTIONS" section of the search report. We only want the description of the land, and not the first and last lines that get listed in that section.",
        "deed": "The legal description of the property specified in the deed. The legal description is typically the lot, size of the lot and where it was recorded. There can be multiple lots associated with a property, so also identify if there are multiple legal descriptions."
        "analysis": "Based on the above information, determine if the legal descriptions match, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any other differences should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy",
    }
}

Return only the JSON. Do not include any additional text.`,
    }),
  );

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `You will be provided with a new order document, and a property search report, which contains a deed.

Please extract the following current deed information which is located in just the search report document, and return them in a JSON format. If any information cannot be read or located, please flag that.
The JSON should have a key of 'current_deed' and be a JSON object containing the 'report', 'deed', and 'analysis' values. Here is the desired format:

{
    "current_deed": {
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
        "analysis": "Based on the above information, determine if the current deed information matches, or if there is a discrepancy. Provide the reason for the discrepancy if there is one. We do not care about uppercase vs lowercase, but any other differences should be flagged. Return either "Matching" or "Discrepancy", along with a reason for the discrepancy",
    }
}

Return only the JSON. Do not include any additional text.`,
    }),
  );

  promises.push(
    ai.models.generateContent({
      model,
      config: {
        cachedContent: fileCache.name,
        responseMimeType: "application/json",
      },
      contents: `Analyze the 'JUDGMENTS, LIENS, LIS PENDENS Etc' section of the provided property search report. Use ${searchDate} as the search date for all calculations.

For each listed item (judgment, state tax lien, federal tax lien, ucc financing statement, notice of commencement unreleased mortgage, and lis pendens), calculate the difference in years (or months, as appropriate) between its recording/maturity date and the search date. Use the following validity periods for
the state of ${state}:

${stateGuidelines}

For each item, follow these steps:

1. Calculate the difference between the record/maturity date and the search date.
2. Based on the validity periods above, determine if the item is within its initial validity period. If not, determine if it falls within the renewal window.
3. If the item is not within the initial window, determine if it's within the renewal window.
Based on your analysis, return a JSON with the following structure:

{
    "judgements": {
        "analysis": Based on the provided guidelines return either "No judgement conflicts" or your analysis. If all judgments listed are outside of the windows specified in the provided guidelines, then you should only return the text "No judgment conflicts". For any item between its initial validity window and its renewal limit, the value should include "... could be renewed up to a [respective renewal window] year validity limit...". If any item is within its initial validity period then that item is considered problematic and the value should include "...is within its [respective validity period]..."
    }
}

Return only the JSON. Do not include any additional text.`,
    }),
  );

  console.log("Awaiting all responses...");
  const responses = await Promise.all(promises);
  console.log("All responses received.");

  console.log("Deleting cache...");
  await ai.caches.delete({
    name: fileCache.name,
  });

  console.log("Deleting files...");
  await Promise.all(files.map((file) => ai.files.delete({ name: file.name })));

  for (const response of responses) {
    console.log(JSON.parse(response.text ?? "{}"));
  }
}

const docs = [
  "storage/documents/PRO144553SearchOrderSheet.pdf",
  "storage/documents/PRO144553COMBINED SEARCH.pdf",
];

await runDocumentAnalysis(
  docs.map((doc) => path.join(__dirname, "..", "..", doc)),
);

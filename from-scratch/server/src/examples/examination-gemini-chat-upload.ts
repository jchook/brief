import "dotenv/config";
import { GoogleGenAI, createPartFromUri } from "@google/genai";
import fs from "fs/promises";
import path from "path";
import { lookup as mimeLookup } from "mime-types";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function uploadToGemini(
  filePath: string,
): Promise<{ fileUri: string; mimeType: string }> {
  const fileName = path.basename(filePath);
  const buffer = await fs.readFile(filePath);
  const mimeType = mimeLookup(fileName) || "application/octet-stream";

  const file = await ai.files.upload({
    file: new globalThis.Blob([buffer], { type: mimeType }),
    config: { mimeType: mimeType as string },
  });

  if (!file.uri) {
    throw new Error(`Upload failed: missing URI for file ${fileName}`);
  }

  return { fileUri: file.uri, mimeType };
}

export async function runDocumentAnalysis(
  files: { fileUri: string; mimeType: string }[],
) {
  const parts = [
    ...files.map((f) => createPartFromUri(f.fileUri, f.mimeType)),
    `Extract and compare the following from the attached property-related documents:

Return structured JSON:
{
  "names": {
    "order": string,
    "report": string,
    "deed": string,
    "analysis": string
  },
  "addresses": {
    "order": string,
    "report": string,
    "deed": string,
    "analysis": string
  }
}`,
  ];

  const chat = ai.chats.create({
    model: "gemini-2.0-flash",
    history: [],
  });

  const response1 = await chat.sendMessage({
    config: {
      responseMimeType: "application/json",
    },
    message: parts,
  });

  const response2 = await chat.sendMessage({
    config: {
      responseMimeType: "application/json",
    },
    message: "Now extract the county and current deed information.",
  });

  return [response1.text, response2.text];
}

// Example usage:
const uploaded = await Promise.all([
  uploadToGemini(
    "./storage/documents/20250323T233549Z_234a834bb6b5_MBT133275_Copies.pdf",
  ),
]);
runDocumentAnalysis(uploaded).then((responses) => {
  responses.map((response) => {
    console.log(response);
  });
});

import fs from "fs/promises";
import path from "path";
import { lookup as mimeLookup } from "mime-types";
import { createHash } from "crypto";
import { ai } from "./ai";

export async function uploadToGemini(
  filePath: string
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
        `File ${fileName} already exists with SHA256 hash ${sha256HashB64}.`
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


import type { Document } from "src/gen";

export function getDocumentFileUrl(document: Document): string {
  return `/v1/documents/${document.id}/file`;
}

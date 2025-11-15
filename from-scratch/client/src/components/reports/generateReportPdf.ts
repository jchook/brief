import { pdf, DocumentProps } from "@react-pdf/renderer";
import type { ArtifactWithData } from "src/gen";
import { Report } from "./Report";
import React, { ReactElement } from "react";

export async function generateReportPdf(
  artifact: ArtifactWithData
): Promise<Blob> {
  return await pdf(
    React.createElement(Report, {
      artifact,
    }) as unknown as ReactElement<DocumentProps>
  ).toBlob();
}

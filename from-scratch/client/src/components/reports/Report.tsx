import { Document } from "@react-pdf/renderer";
import { RefinanceOrderReport } from "./RefinanceOrderReport";
import type { ArtifactWithData, ArtifactWithDataFormatKeyEnum } from "src/gen";

// Define the supported report types
export type ReportType = "refinanceOrderReport" | "markdown";

// Define the base report data type
export interface BaseReportData {
  [key: string]: any;
}

// Define the report component type
export type ReportComponent = React.ComponentType<{ data: BaseReportData }>;

// Map of report types to their components
const reportComponents = {
  refinanceOrderReport: RefinanceOrderReport,
  markdown: () => <Document>Not implemented</Document>, // Placeholder for markdown reports
} as const;

// Type guard to check if a string is a valid report type
function isReportType(method: string): method is ArtifactWithDataFormatKeyEnum {
  return method in reportComponents;
}

// HOC to create a dynamic report component
export function Report({ artifact }: { artifact?: ArtifactWithData }) {
  if (!artifact) {
    return null;
  }

  const formatKey = artifact.formatKey;

  if (!formatKey || !isReportType(formatKey)) {
    throw new Error(`Unsupported report type: ${formatKey}`);
  }

  switch (artifact.formatKey) {
    case "refinanceOrderReport":
      return <RefinanceOrderReport data={artifact.data} />;
    case "markdown":
      return <Document>{artifact.data}</Document>; // Placeholder for markdown reports
    default:
      throw new Error(`Unsupported report type: ${formatKey}`);
  }
}

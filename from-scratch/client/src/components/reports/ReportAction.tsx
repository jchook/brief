import { useState, useEffect } from "react";
import { useGetArtifactsId } from "src/gen";
import { pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { Report } from "./Report";
import { Button } from "@mantine/core";
import { IconDownload, IconEye } from "@tabler/icons-react";

interface ReportActionProps {
  artifactId: number;
  mode: "download" | "view";
  children?: React.ReactNode;
  loadingComponent?: React.ReactNode;
  style?: React.CSSProperties;
}

function DefaultActionButton({ mode }: { mode: "download" | "view" }) {
  return (
    <Button
      variant="light"
      leftSection={
        mode === "download" ? <IconDownload size={16} /> : <IconEye size={16} />
      }
      fullWidth
    >
      {mode === "download" ? "Download" : "View Report"}
    </Button>
  );
}

export function ReportAction({
  artifactId,
  mode,
  children,
  loadingComponent,
  style,
}: ReportActionProps) {
  const [shouldLoad, setShouldLoad] = useState(false);
  const { data: artifact, isLoading } = useGetArtifactsId(artifactId, {
    query: {
      enabled: shouldLoad,
    },
  });

  const handleReportAction = async (
    artifact: any,
    mode: "download" | "view"
  ) => {
    try {
      // Get filename without extension
      const pathParts = artifact.path.split("/");
      const filename = pathParts[pathParts.length - 1];
      const fileName = `${filename.replace(/\.[^/.]+$/, "")}.pdf`;

      // Generate PDF blob
      const { generateReportPdf } = await import("./generateReportPdf");
      const blob = await generateReportPdf(artifact);

      if (mode === "download") {
        saveAs(blob, fileName);
      } else {
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, "_blank");
        // Clean up blob URL after 1 minute
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      }
    } catch (error) {
      console.error(`Failed to ${mode} PDF:`, error);
    }
  };

  // Auto-trigger action when artifact loads and reset shouldLoad
  useEffect(() => {
    if (artifact && shouldLoad) {
      handleReportAction(artifact, mode).finally(() => {
        setShouldLoad(false);
      });
    }
  }, [artifact, shouldLoad, mode]);

  const button = children || <DefaultActionButton mode={mode} />;

  return (
    <div onClick={() => setShouldLoad(true)} style={style}>
      {isLoading ? loadingComponent || button : button}
    </div>
  );
}

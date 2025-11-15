import { createFileRoute } from "@tanstack/react-router";
import {
  useGetOrdersId,
  usePostExaminations,
  useGetOrdersIdExaminations,
  useGetMethods,
} from "src/gen";
import {
  Card,
  Text,
  Group,
  Badge,
  Stack,
  Button,
  Anchor,
  Select,
  Tooltip,
  SimpleGrid,
  Modal,
  Code,
  useMantineTheme,
} from "@mantine/core";
import {
  IconFile,
  IconPlayerPlay,
  IconDownload,
  IconMapPin,
  IconInfoCircle,
  IconAlertCircle,
  IconCopy,
  IconEye,
} from "@tabler/icons-react";
import { Breadcrumbs } from "src/components/Breadcrumbs";
import { MaxWidth } from "src/components/MaxWidth";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef, Suspense } from "react";
import { LazyFilePond } from "src/components/LazyFilePond";
import "filepond/dist/filepond.min.css";
import { getDocumentFileUrl } from "src/utils/document";
import { timeAgo } from "src/utils/date";
import { ReportAction } from "src/components/reports/ReportAction";

export const Route = createFileRoute("/orders_/$orderId")({
  component: OrderDetail,
});

export function OrderDetail() {
  const { orderId } = Route.useParams();
  const order = useGetOrdersId(Number(orderId));
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [shouldPoll, setShouldPoll] = useState(true);
  const [selectedMethodKey, setSelectedMethodKey] = useState<string | null>(
    null
  );
  const prevShouldPollRef = useRef(shouldPoll);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [selectedError, setSelectedError] = useState<string | null>(null);
  const theme = useMantineTheme();

  // Fetch methods
  const methods = useGetMethods();

  // Set default method when methods are loaded
  useEffect(() => {
    if (methods.data && methods.data.length > 0 && !selectedMethodKey) {
      setSelectedMethodKey(methods.data[0].key);
    }
  }, [methods.data, selectedMethodKey]);

  // Polling for examinations
  const examinations = useGetOrdersIdExaminations(Number(orderId), {
    query: {
      refetchInterval: shouldPoll ? 2000 : false, // Poll every few seconds if shouldPoll is true
    },
  });

  // Manange shouldPoll state
  useEffect(() => {
    if (examinations.data) {
      const hasActiveExaminations = examinations.data.some(
        (exam: { status: string }) =>
          exam.status !== "completed" && exam.status !== "error"
      );
      setShouldPoll(hasActiveExaminations);
    }
  }, [examinations.data]);

  // Invalidate order query when polling stops
  useEffect(() => {
    if (prevShouldPollRef.current && !shouldPoll) {
      queryClient.invalidateQueries({ queryKey: order.queryKey });
    }
    prevShouldPollRef.current = shouldPoll;
  }, [shouldPoll, queryClient, order.queryKey]);

  // Create examination mutation
  const { mutate: createExamination, isPending } = usePostExaminations({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: examinations.queryKey });
        setShouldPoll(true);
      },
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "green";
      case "error":
        return "red";
      case "processing":
        return "blue";
      case "queued":
        return "yellow";
      default:
        return "gray";
    }
  };

  if (!order.data) {
    return <div>Loading...</div>;
  }

  const breadcrumbs = [
    { title: "Orders", href: "/orders" },
    { title: order.data.name || `Order #${orderId}` },
  ];

  const isProcessing =
    examinations.data?.some((exam) =>
      ["queued", "processing"].includes(exam.status)
    ) ?? false;

  return (
    <MaxWidth>
      <Stack gap="md">
        <Breadcrumbs items={breadcrumbs} />
        <Card withBorder>
          <Group justify="space-between" mb="md">
            <Text size="xl" fw={700}>
              {order.data.name || `Order #${orderId}`}
            </Text>
            <Badge
              color={getStatusColor(
                examinations.data?.[0]?.status ||
                  order.data.examinations[0]?.status ||
                  "created"
              )}
            >
              {examinations.data?.[0]?.status ||
                order.data.examinations[0]?.status ||
                "created"}
            </Badge>
          </Group>
          <Group gap="xs" align="flex-start" wrap="nowrap" mb="xs">
            <IconInfoCircle size={16} style={{ opacity: 0.6, marginTop: 3 }} />
            <Text size="sm" c="dimmed" style={{ flex: 1 }}>
              {order.data.description ||
                "Description will be determined by AI when you run an examination."}
            </Text>
          </Group>
          <Group gap="xs" align="center">
            <IconMapPin size={16} style={{ opacity: 0.6 }} />
            <Text size="sm" c="dimmed">
              {order.data.location || "TBD"}
            </Text>
          </Group>
        </Card>

        <Card withBorder>
          <Text size="lg" fw={700} mb="md">
            Documents
          </Text>
          <Stack>
            <Suspense fallback={<div className="filepond--root filepond--hopper" />}>
              <LazyFilePond
                files={files}
                onupdatefiles={(files) =>
                  setFiles(files.map((f) => f.file as File))
                }
                allowMultiple={true}
                maxFiles={6}
                maxParallelUploads={3}
                onprocessfile={(error, file) => {
                  if (!error) {
                    queryClient.invalidateQueries({ queryKey: order.queryKey });
                    setFiles((prevFiles) =>
                      prevFiles.filter((f) => f !== file.file)
                    );
                  }
                }}
                server={{
                  process: {
                    url: `/v1/documents?orderId=${orderId}`,
                    timeout: 20000,
                  },
                }}
                name="files"
                labelIdle='Drag & Drop your files or <span class="filepond--label-action">Browse</span>'
              />
            </Suspense>
            {order.data.documents.map((doc) => (
              <Group key={doc.id}>
                <IconFile size={16} />
                <Anchor
                  href={getDocumentFileUrl(doc)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {doc.filename}
                </Anchor>
                <Tooltip label={new Date(doc.uploadedAt).toLocaleString()}>
                  <Text size="sm" c="dimmed">
                    {timeAgo(doc.uploadedAt)}
                  </Text>
                </Tooltip>
              </Group>
            ))}
          </Stack>
        </Card>

        <Card withBorder>
          <Group justify="space-between" mb="md">
            <Text size="lg" fw={700}>
              Examinations
            </Text>
            <Group>
              <Select
                value={selectedMethodKey}
                onChange={(value) => setSelectedMethodKey(value)}
                data={
                  methods.data?.map((method) => ({
                    value: method.key,
                    label: method.name,
                  })) ?? []
                }
                size="sm"
                style={{ width: "200px" }}
              />
              <Button
                leftSection={<IconPlayerPlay size={16} />}
                disabled={
                  order.data.documents.length === 0 || !selectedMethodKey
                }
                variant="light"
                onClick={() => {
                  createExamination({
                    data: {
                      orderId: Number(orderId),
                      method: selectedMethodKey!,
                    },
                  });
                }}
              >
                {order.data.documents.length === 0
                  ? "No Documents Available"
                  : !selectedMethodKey
                    ? "Select Method"
                    : "Start Examination"}
              </Button>
            </Group>
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            {isPending && (
              <Card withBorder p="md">
                <Stack gap="xs">
                  <Group justify="space-between" align="flex-start">
                    <Stack gap={4}>
                      <Text size="sm" fw={700}>
                        {methods.data?.find((m) => m.key === selectedMethodKey)
                          ?.name || selectedMethodKey}
                      </Text>
                      <Text size="xs" c="dimmed">
                        Creating...
                      </Text>
                      <Text size="xs" c="dimmed">
                        -
                      </Text>
                    </Stack>
                    <Badge color="gray">Creating</Badge>
                  </Group>
                  <Button
                    variant="light"
                    leftSection={<IconDownload size={16} />}
                    disabled
                    loading
                    fullWidth
                    c="dimmed"
                  >
                    Processing...
                  </Button>
                </Stack>
              </Card>
            )}
            {(examinations.data ?? []).map((exam) => (
              <Card key={exam.id} withBorder p="md">
                <Stack gap="xs">
                  <Group justify="space-between" align="flex-start">
                    <Stack gap={4}>
                      <Text size="sm" fw={700}>
                        {methods.data?.find((m) => m.key === exam.method)
                          ?.name || exam.method}
                      </Text>
                      <Tooltip
                        label={new Date(exam.createdAt).toLocaleString()}
                      >
                        <Text size="xs" c="dimmed">
                          {timeAgo(exam.createdAt)}
                        </Text>
                      </Tooltip>
                      <Text size="xs" c="dimmed">
                        #{exam.id}
                      </Text>
                    </Stack>
                    <Badge color={getStatusColor(exam.status)}>
                      {exam.status}
                    </Badge>
                  </Group>
                  {exam.status === "error" ? (
                    <Button
                      variant="light"
                      color="red"
                      leftSection={<IconAlertCircle size={16} />}
                      onClick={() => {
                        setSelectedError(
                          exam.statusMessage || "An unknown error occurred"
                        );
                        setErrorModalOpen(true);
                      }}
                      fullWidth
                    >
                      View Error Details
                    </Button>
                  ) : ["queued", "processing"].includes(exam.status) ? (
                    <Button
                      variant="light"
                      leftSection={<IconDownload size={16} />}
                      loading
                      fullWidth
                    >
                      Processing...
                    </Button>
                  ) : (
                    <Group gap={4} wrap="nowrap" style={{ width: "100%" }}>
                      <ReportAction
                        artifactId={exam.artifacts?.[0]?.id}
                        mode="download"
                        style={{ flex: 1 }}
                      />
                      <ReportAction
                        artifactId={exam.artifacts?.[0]?.id}
                        mode="view"
                        style={{ width: "auto" }}
                      >
                        <Button
                          variant="light"
                          disabled={!exam.artifacts?.length}
                          px="xs"
                          title="View Report"
                        >
                          <IconEye size={16} />
                        </Button>
                      </ReportAction>
                    </Group>
                  )}
                </Stack>
              </Card>
            ))}
          </SimpleGrid>
        </Card>

        <Modal
          opened={errorModalOpen}
          onClose={() => setErrorModalOpen(false)}
          title={
            <Text size="xl" fw={700} c="red">
              Examination Error
            </Text>
          }
          size="lg"
        >
          <Stack>
            <Text size="sm" c="dimmed">
              The examination encountered an error while processing. Here are
              the details:
            </Text>
            <Code
              block
              style={{
                backgroundColor: theme.colors.red[0],
                border: `1px solid ${theme.colors.red[6]}`,
              }}
            >
              {selectedError}
            </Code>
            <Group justify="flex-end">
              <Button
                variant="light"
                color="red"
                leftSection={<IconCopy size={16} />}
                onClick={() => {
                  if (selectedError) {
                    navigator.clipboard.writeText(selectedError);
                  }
                }}
              >
                Copy Error
              </Button>
              <Button
                variant="light"
                color="gray"
                onClick={() => setErrorModalOpen(false)}
              >
                Dismiss
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Stack>
    </MaxWidth>
  );
}

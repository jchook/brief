import { createFileRoute } from "@tanstack/react-router";
import { useGetMetaInfo } from "src/gen";
import { Text, Stack, Code, Group, Card, Anchor } from "@mantine/core";
import { MaxWidth } from "src/components/MaxWidth";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

function formatValue(value: unknown): React.ReactNode {
  if (value === undefined || value === null) {
    return (
      <Code c="dimmed" fs="italic">
        undefined
      </Code>
    );
  }

  if (typeof value === "number") {
    return <Code c="red">{value}</Code>;
  }

  if (typeof value === "string") {
    // Check if it's a version string (e.g., v1.2.3, 1.2.3) or git commit hash
    if (/^v?[\d.]+$/.test(value) || /^[0-9a-f]{7,40}$/i.test(value)) {
      return <Code c="red">{value}</Code>;
    }
    // Check if it's a filepath or URL
    if (
      value.startsWith("/") ||
      value.includes("/") ||
      value.includes("\\") ||
      /^https?:\/\//.test(value) ||
      /^[a-z]+:\/\//.test(value)
    ) {
      return <Code c="blue">{value}</Code>;
    }
    return <Text c="gray.7">{value}</Text>;
  }

  if (typeof value === "boolean") {
    return <Code c="violet">{value.toString()}</Code>;
  }

  return <Code block>{JSON.stringify(value, null, 2)}</Code>;
}

function HomeComponent() {
  const { data: info } = useGetMetaInfo();
  return (
    <MaxWidth>
      <Stack p="md">
        <Text size="xl" fw={700}>
          Madison AI Platform
        </Text>
        <Text size="sm" c="dimmed">
          Empowering Research Excellence
        </Text>
        <Group>
          <Anchor
            href="/v1/meta/docs/"
            target="_blank"
            rel="noopener noreferrer"
          >
            API Documentation
          </Anchor>
          <Anchor
            href="/v1/admin/queues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Admin Queues
          </Anchor>
        </Group>
        {info && (
          <Card withBorder>
            <Card.Section p="md">
              <Text fw={500} size="sm" c="dimmed">
                API Information
              </Text>
            </Card.Section>
            <Stack gap="sm">
              {Object.entries(info).map(([key, value]) => (
                <Group key={key} gap="sm">
                  <Text fw={500} c="dimmed">
                    {key}:
                  </Text>
                  {formatValue(value)}
                </Group>
              ))}
            </Stack>
          </Card>
        )}
      </Stack>
    </MaxWidth>
  );
}

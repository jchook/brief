import {
  createFileRoute,
  useNavigate,
  Outlet,
  Link,
} from "@tanstack/react-router";
import { useGetOrders } from "src/gen";
import {
  Card,
  Badge,
  Group,
  Text,
  Stack,
  Title,
  TextInput,
  Button,
} from "@mantine/core";
import {
  IconFile,
  IconMapPin,
  IconInfoCircle,
  IconSearch,
  IconPlus,
} from "@tabler/icons-react";
import { useState, useMemo } from "react";
import { useDebouncedValue } from "@mantine/hooks";
import { MaxWidth } from "src/components/MaxWidth";

export const Route = createFileRoute("/orders")({
  component: Orders,
});

function Orders() {
  const getOrders = useGetOrders();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search, 200);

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

  const filteredOrders = useMemo(() => {
    if (!getOrders.data) return [];
    if (!debouncedSearch) return getOrders.data;

    const searchLower = debouncedSearch.toLowerCase();
    return getOrders.data.filter((order) => {
      const searchableText = [
        order.name,
        order.description,
        order.location,
        order.examinations[0]?.status,
        `Order #${order.id}`,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(searchLower);
    });
  }, [getOrders.data, debouncedSearch]);

  return (
    <MaxWidth>
      <Stack gap="md">
        <Group justify="space-between" mb="md">
          <TextInput
            placeholder="Search orders..."
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            leftSection={<IconSearch size={16} style={{ opacity: 0.6 }} />}
            style={{ flex: 1 }}
          />
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => navigate({ to: "/new/order" })}
          >
            New Order
          </Button>
        </Group>

        {filteredOrders.map((order) => (
          <Link
            key={order.id}
            to="/orders/$orderId"
            params={{ orderId: String(order.id) }}
            style={{ textDecoration: "none" }}
          >
            <Card
              shadow="sm"
              padding="lg"
              radius="md"
              withBorder
              style={{ cursor: "pointer" }}
            >
              <Stack gap="xs">
                <Title order={3}>{order.name || `Order #${order.id}`}</Title>

                <Group gap="xs" align="flex-start" wrap="nowrap">
                  <IconInfoCircle
                    size={16}
                    style={{ opacity: 0.6, marginTop: 3 }}
                  />
                  <Text size="sm" c="dimmed" style={{ flex: 1 }}>
                    {order.description ||
                      "Description will be determined by AI when you run an examination."}
                  </Text>
                </Group>

                <Group gap="xs" align="center">
                  <IconMapPin size={16} style={{ opacity: 0.6 }} />
                  <Text size="sm" c="dimmed">
                    {order.location || "TBD"}
                  </Text>
                </Group>

                <Group justify="space-between" mt="sm">
                  <Badge
                    color={getStatusColor(order.examinations[0]?.status)}
                    variant="light"
                  >
                    {order.examinations[0]?.status || "none"}
                  </Badge>

                  <Group gap="xs">
                    <IconFile size={16} style={{ opacity: 0.6 }} />
                    <Text size="sm" c="dimmed">
                      {order.documents.length} documents
                    </Text>
                  </Group>
                </Group>
              </Stack>
            </Card>
          </Link>
        ))}
      </Stack>
      <Outlet />
    </MaxWidth>
  );
}

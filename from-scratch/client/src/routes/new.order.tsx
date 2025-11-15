import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePostOrders } from "src/gen";
import { Button, Text, TextInput, Stack, Title, Textarea } from "@mantine/core";
import { useForm } from "@mantine/form";
import { MaxWidth } from "src/components/MaxWidth";

export const Route = createFileRoute("/new/order")({
  component: NewOrder,
});

function NewOrder() {
  const navigate = useNavigate();
  const postOrders = usePostOrders({
    mutation: {
      onSuccess: (data) => {
        navigate({
          to: "/orders/$orderId",
          params: { orderId: String(data.id) },
        });
      },
    },
  });

  const form = useForm({
    initialValues: {
      name: "",
      description: "",
      location: "",
    },
    validate: {},
  });

  return (
    <MaxWidth>
      <form
        onSubmit={form.onSubmit((values) => {
          postOrders.mutate({ data: values });
        })}
      >
        <Stack gap="md">
          <Title order={2}>Create New Order</Title>
          <Text size="sm" c="dimmed">
            Missing fields will be determined by AI.
          </Text>

          <TextInput
            label="Name"
            placeholder="Enter order name"
            {...form.getInputProps("name")}
          />

          <Textarea
            label="Description"
            placeholder="Enter order description"
            {...form.getInputProps("description")}
          />

          <TextInput
            label="Location"
            placeholder="Enter location"
            {...form.getInputProps("location")}
          />

          <Button type="submit" loading={postOrders.isPending}>
            Create Order
          </Button>
        </Stack>
      </form>
    </MaxWidth>
  );
}

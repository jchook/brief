import { Readable } from "node:stream";
import { z } from "zod";
import { createSchemaFactory, createSelectSchema } from "drizzle-zod";
import { artifacts, documents, examinations, orders } from "../db/schema";
import { formats, formatKeys } from "../methods/formats";

// Re-export schema
export { MethodSchema as Method } from "../methods";

const { createInsertSchema } = createSchemaFactory({
  coerce: {
    date: true,
  },
});

// ID as a url param, e.g. /api/orders/:id
export const IdParam = z.coerce
  .number()
  .int()
  .positive()
  .max(2 ** 31 - 1)
  .describe("Entity ID")
  .openapi({
    ref: "IdParam",
    description: "Entity ID",
  });

export const Id = z
  .number()
  .int()
  .positive()
  .max(2 ** 31 - 1)
  .openapi({
    ref: "Id",
    description: "Entity ID",
  });

// Consistent date to avoid arbitrary doc changes during generation
const ExampleDate = new Date("2025-05-01T08:46:40Z");

export const Artifact = createSelectSchema(artifacts)
  .extend({
    id: Id,
    formatKey: z.enum([formatKeys[0], ...formatKeys.slice(1)]),
  })
  .openapi({
    ref: "Artifact",
    example: {
      id: 1,
      examinationId: 42,
      path: "/path/to/artifact",
      formatKey: "refinanceOrderReport",
      createdAt: ExampleDate,
    },
  });

export const ArtifactWithData = z.discriminatedUnion("formatKey", [
  // Hack to tell TypeScript that discriminated union has at least one element
  Artifact.extend({
    formatKey: z.literal(formats[0].key),
    data: formats[0].schema,
  }).openapi({ ref: `ArtifactWithData_${formats[0].key}` }),
  ...formats.slice(1).map((format) =>
    Artifact.extend({
      formatKey: z.literal(format.key),
      data: format.schema,
    }).openapi({ ref: `ArtifactWithData_${format.key}` })
  ),
]).openapi({
  ref: "ArtifactWithData",
});

// BinaryLike represents any file-like object that fastify will pipe through
// as raw bytes to the client. This is used to type-check file download schemas.
type BinaryLike = Readable | Buffer;
export const Binary = z
  .custom<BinaryLike>(() => true)
  .openapi({
    ref: "Binary",
    type: "string",
    format: "binary",
    description: "Raw file bytes",
  });

export const Document = createSelectSchema(documents)
  .extend({ id: Id })
  .openapi({
    ref: "Document",
    example: {
      id: 1,
      orderId: 42,
      filename: "Document_1.pdf",
      storageType: "local",
      storagePath: "/path/to/document",
      mimetype: "application/pdf",
      size: 123456,
      uploadedAt: ExampleDate,
    },
  });

export const ErrorResponse = z.object({
  error: z.string(),
});

export const Order = createSelectSchema(orders)
  .extend({ id: Id })
  .openapi({
    ref: "Order",
    example: {
      id: 42,
      name: "Refinance #42",
      description: "Residential refinance of 123 Main St",
      location: "FL",
      createdAt: ExampleDate,
    },
  });

export const OrderPost = createInsertSchema(orders).openapi({
  ref: "OrderPost",
  example: {
    name: "Refinance Order",
    description: "Residential refinance of 123 Main St",
    location: "FL",
  },
});

export const Examination = createSelectSchema(examinations)
  .extend({ id: Id })
  .openapi({
    ref: "Examination",
    example: {
      id: 1,
      orderId: 42,
      method: "refinanceOrder",
      status: "queued",
      statusMessage: "",
      createdAt: ExampleDate,
    },
  });

export const ExaminationWithArtifacts = Examination.extend({
  artifacts: z.array(Artifact),
}).openapi({
  ref: "ExaminationWithArtifacts",
  example: {
    id: 1,
    orderId: 42,
    method: "refinanceOrder",
    status: "queued",
    statusMessage: "",
    createdAt: ExampleDate,
    artifacts: [
      {
        id: 1,
        examinationId: 1,
        formatKey: "refinanceOrderReport",
        createdAt: ExampleDate,
        path: "/path/to/artifact",
      },
    ],
  },
});

export const ExaminationWithArtifactsWithData = ExaminationWithArtifacts.extend({
  artifacts: z.array(ArtifactWithData),
}).openapi({
  ref: "ExaminationWithArtifactsWithData",
});

export const ExaminationPost = createInsertSchema(examinations).openapi({
  example: {
    orderId: 1,
    method: "refinanceOrder",
  },
});

export const OrderWithDocuments = Order.extend({
  documents: z.array(Document),
});

export const OrderWithDocumentsAndExaminations = Order.extend({
  documents: z.array(Document),
  examinations: z.array(Examination),
});

export const OrderWithDocumentsAndExaminationsAndArtifacts = Order.extend({
  documents: z.array(Document),
  examinations: z.array(ExaminationWithArtifacts),
});

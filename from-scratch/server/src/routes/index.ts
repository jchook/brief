import fs from "fs";
import path from "path";
import { createHash } from "node:crypto";
import { pipeline, Transform } from "node:stream";
import { promisify } from "node:util";
import { z } from "zod";
import { getVersionString } from "../app/meta";
import {
  ArtifactWithData,
  Binary,
  Document,
  ErrorResponse,
  Examination,
  ExaminationPost,
  ExaminationWithArtifacts,
  ExaminationWithArtifactsWithData,
  IdParam,
  Method,
  Order,
  OrderPost,
  OrderWithDocumentsAndExaminations,
  OrderWithDocumentsAndExaminationsAndArtifacts,
} from "./schema";
import { config, ConfigSchema } from "../app/config";
import { App } from "../app";
import { db } from "../db";
import { artifacts, documents, examinations, orders } from "../db/schema";
import { desc, eq } from "drizzle-orm";
import { examinationQueue } from "../queue/queues";
import { methods } from "../methods";
import { formatsByKey, isFormatKey } from "../methods/formats";

const pipelineAsync = promisify(pipeline);

export function withV1(app: App) {
  app.route({
    method: "POST",
    url: "/examinations",
    schema: {
      description: "Create a new examination",
      tags: ["Examinations"],
      body: ExaminationPost,
      response: {
        201: Examination,
      },
    },
    handler: async (req, res) => {
      const [created] = await db
        .insert(examinations)
        .values({
          status: "queued",
          ...req.body,
        })
        .returning();

      // Queue the examination for processing
      await examinationQueue.add("process-examination", {
        examinationId: created.id,
      });

      return res.status(201).send(created);
    },
  });

  app.route({
    method: "GET",
    url: "/methods",
    schema: {
      description: "Get a list of examination methods",
      tags: ["Methods"],
      response: {
        200: z.array(Method),
      },
    },
    handler: async () => {
      return methods;
    },
  });

  app.route({
    method: "POST",
    url: "/orders",
    schema: {
      description: "Create a new order",
      tags: ["Orders"],
      body: OrderPost,
      response: {
        201: Order,
      },
    },
    handler: async (req, res) => {
      const [created] = await db.insert(orders).values(req.body).returning();
      return res.status(201).send(created);
    },
  });

  app.route({
    method: "GET",
    url: "/orders",
    schema: {
      description: "Get a list of recent orders",
      tags: ["Orders"],
      response: {
        200: z.array(OrderWithDocumentsAndExaminations),
      },
    },
    handler: async () => {
      return db.query.orders.findMany({
        orderBy: desc(orders.id),
        limit: 50,
        with: {
          documents: {
            orderBy: desc(documents.id),
            limit: 100,
          },
          examinations: {
            orderBy: desc(examinations.id),
            limit: 100,
          },
        },
      });
    },
  });

  app.route({
    method: "GET",
    url: "/orders/:id",
    schema: {
      description: "Get an order by ID",
      tags: ["Orders"],
      params: z.object({ id: IdParam }),
      response: {
        200: OrderWithDocumentsAndExaminationsAndArtifacts,
      },
    },
    handler: async (req) => {
      return await db.query.orders.findFirst({
        where: eq(orders.id, req.params.id),
        with: {
          documents: true,
          examinations: {
            with: {
              artifacts: true,
            },
          },
        },
      });
    },
  });

  app.route({
    method: "GET",
    url: "/orders/:id/examinations",
    schema: {
      description: "Get examinations for an order (useful for polling status)",
      tags: ["Examinations"],
      params: z.object({ id: IdParam }),
      response: {
        200: z.array(ExaminationWithArtifacts),
      },
    },
    handler: async (req) => {
      return db.query.examinations.findMany({
        where: eq(examinations.orderId, req.params.id),
        orderBy: desc(examinations.id),
        limit: 50,
        with: {
          artifacts: true,
        },
      });
    },
  });

  app.route({
    method: "POST",
    url: "/documents",
    schema: {
      description: "Upload documents for an order",
      tags: ["Documents"],
      querystring: z.object({
        orderId: z.coerce.number().int().positive(),
      }),
      response: {
        200: z.object({
          message: z.string(),
          documents: z.array(Document),
        }),
      },
    },
    handler: async (req, res) => {
      const orderId = req.query.orderId;
      const parts = req.parts();
      const insertedDocs: any[] = [];

      for await (const part of parts) {
        if (part.type === "file") {
          part.file.on("error", (err) => {
            req.log.error({ err }, "File stream error");
          });
          const originalName = part.filename ?? "unnamed";
          const hash = createHash("sha256");
          const ext = path.extname(originalName);
          const base = path.basename(originalName, ext);
          const tmpPath = path.join(
            config.documentStore,
            `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          );
          const tmpFile = fs.createWriteStream(tmpPath);

          let totalBytes = 0;

          await pipelineAsync(
            part.file,
            new Transform({
              transform(chunk, _enc, cb) {
                hash.update(chunk);
                totalBytes += chunk.length;
                cb(null, chunk);
              },
            }),
            tmpFile,
          );

          const digest = hash.digest("hex").slice(0, 12);
          const prefix = `${digest}_`;
          const maxBaseLength = 255 - prefix.length - ext.length;

          const safeBase = base.slice(0, maxBaseLength);
          const safeFilename = `${prefix}${safeBase}${ext}`;
          const orderDir = path.join(config.documentStore, orderId.toString());
          await fs.promises.mkdir(orderDir, { recursive: true });
          const finalPath = path.join(orderDir, safeFilename);

          const [inserted] = await db
            .insert(documents)
            .values({
              orderId,
              filename: originalName,
              mimetype: part.mimetype || null,
              size: totalBytes,
              storagePath: finalPath,
              storageType: "local",
            })
            .returning();

          await fs.promises.rename(tmpPath, finalPath);
          insertedDocs.push(inserted);
        } else {
          req.log.info("Received field:", part.fieldname, part.value);
        }
      }

      return res.status(200).send({
        message: "Documents uploaded",
        documents: insertedDocs,
      });
    },
  });

  app.route({
    method: "GET",
    url: "/documents/:id/file",
    schema: {
      description: "Download a document file",
      tags: ["Documents"],
      params: z.object({ id: IdParam }),
      response: {
        200: {
          description: "Raw file bytes",
          content: {
            "application/octet-stream": {
              schema: Binary,
            },
          },
        },
        404: ErrorResponse.openapi({
          example: { error: "Document not found" },
        }),
      },
    },
    handler: async (req, res) => {
      const document = await db.query.documents.findFirst({
        where: eq(documents.id, req.params.id),
      });

      if (!document) {
        return res.status(404).send({ error: "Document not found" });
      }

      // Check if file exists based on storage type
      try {
        await fs.promises.access(document.storagePath);
      } catch (err) {
        return res.status(404).send({ error: "File not found" });
      }

      // Set appropriate headers
      res.header(
        "Content-Type",
        document.mimetype || "application/octet-stream",
      );
      res.header(
        "Content-Disposition",
        `inline; filename="${document.filename}"`,
      );
      if (document.size) {
        res.header("Content-Length", document.size.toString());
      }

      return res.send(fs.createReadStream(document.storagePath));
    },
  });

  app.route({
    method: "GET",
    url: "/examinations/:id",
    schema: {
      description: "Get an examination with artifacts",
      tags: ["Examinations"],
      params: z.object({ id: IdParam }),
      response: {
        200: ExaminationWithArtifactsWithData,
        400: ErrorResponse.openapi({
          example: { error: "Invalid or unsupported format key" },
        }),
        404: ErrorResponse.openapi({
          example: { error: "Examination not found" },
        }),
      },
    },
    handler: async (req, res) => {
      const examination = await db.query.examinations.findFirst({
        where: eq(examinations.id, req.params.id),
        with: {
          artifacts: true,
        },
      });

      for (const artifact of examination?.artifacts || []) {
        if (
          !isFormatKey(artifact.formatKey) ||
          !formatsByKey[artifact.formatKey]
        ) {
          return res
            .status(400)
            .send({ error: "Invalid or unsupported format key" });
        }
      }

      if (!examination) {
        return res.status(404).send({ error: "Examination not found" });
      }

      // Parse each artifact's data
      const artifactsWithData = await Promise.all(
        examination.artifacts.map(async (artifact) => {
          if (
            !isFormatKey(artifact.formatKey) ||
            !formatsByKey[artifact.formatKey]
          ) {
            throw new Error("Invalid or unsupported format key");
          }

          const fileContent = await fs.promises.readFile(
            artifact.path,
            "utf-8",
          );
          const rawData = JSON.parse(fileContent);

          // Validate against the format's schema
          const format = formatsByKey[artifact.formatKey];
          const data = format.schema.parse(rawData);

          return { ...artifact, data };
        }),
      );

      return {
        ...examination,
        artifacts: artifactsWithData,
      };
    },
  });

  app.route({
    method: "GET",
    url: "/artifacts/:id",
    schema: {
      description: "Get an artifact with its data",
      tags: ["Artifacts"],
      params: z.object({ id: IdParam }),
      response: {
        200: ArtifactWithData,
        400: ErrorResponse.openapi({
          example: { error: "Invalid or unsupported format key" },
        }),
        404: ErrorResponse.openapi({
          example: { error: "Examination not found" },
        }),
      },
    },
    handler: async (req, res) => {
      const artifact = await db.query.artifacts.findFirst({
        where: eq(artifacts.id, req.params.id),
      });

      if (!artifact) {
        return res.status(404).send({ error: "Artifact not found" });
      }

      // Parse each artifact's data
      if (
        !isFormatKey(artifact.formatKey) ||
        !formatsByKey[artifact.formatKey]
      ) {
        return res
          .status(400)
          .send({ error: "Invalid or unsupported format key" });
      }

      const fileContent = await fs.promises.readFile(artifact.path, "utf-8");
      const rawData = JSON.parse(fileContent);

      // Validate against the format's schema
      const format = formatsByKey[artifact.formatKey];
      const data = format.schema.parse(rawData);

      return { ...artifact, data };
    },
  });

  app.route({
    method: "GET",
    url: "/meta/docs/json",
    schema: {
      description: "Get this API's OpenAPI specification in JSON format",
      tags: ["Meta"],
    },
    handler: async () => {
      return app.swagger();
    },
  });

  ["/meta/info", "/"].forEach((route) => {
    app.route({
      method: "GET",
      url: route,
      schema: {
        description: "Get this API's version and other meta information",
        tags: ["Meta"],
        response: {
          200: ConfigSchema,
        },
      },
      handler: async () => {
        if (!config.version) {
          config.version = await getVersionString();
        }
        return config;
      },
    });
  });
}

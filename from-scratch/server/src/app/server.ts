import "zod-openapi/extend";
import Fastify from "fastify";
import {
  type FastifyZodOpenApiTypeProvider,
  fastifyZodOpenApiPlugin,
  serializerCompiler,
  validatorCompiler,
  fastifyZodOpenApiTransform,
  fastifyZodOpenApiTransformObject,
} from "fastify-zod-openapi";
import fastifyMultipart from "@fastify/multipart";
import { config } from "./config";
import { withV1 } from "../routes";
import { bullBoard } from "../queue/board";

const fastify = Fastify({
  logger: true,
});

fastify.setValidatorCompiler(validatorCompiler);
fastify.setSerializerCompiler(serializerCompiler);

export const app = fastify.withTypeProvider<FastifyZodOpenApiTypeProvider>();

// Register multipart support for file uploads
app.register(fastifyMultipart, {
  limits: {
    fileSize: config.uploadFileSizeLimit,
  },
});

// Register Bull Board UI
app.register(bullBoard, {
  prefix: "/admin/queues",
  basePath: "/v1/admin/queues",
});

await fastify.register(fastifyZodOpenApiPlugin);
await fastify.register(import("@fastify/swagger"), {
  // Zod support
  transform: fastifyZodOpenApiTransform,
  transformObject: fastifyZodOpenApiTransformObject,

  // Base OpenAPI document
  openapi: {
    openapi: "3.1.0",
    info: {
      title: "Madison API",
      description: "Madison API Documentation",
      version: "1.0.0-alpha",
    },
    servers: [
      {
        url: "/v1",
        description: "Universal",
      },
    ],
    tags: [
      { name: "Documents", description: "Document related end-points" },
      { name: "Examinations", description: "Examination related end-points" },
      { name: "Orders", description: "Order related end-points" },
    ],
    components: {
      securitySchemes: {
        apiKey: {
          type: "apiKey",
          name: "apiKey",
          in: "header",
        },
      },
    },
    externalDocs: {
      url: "https://swagger.io",
      description: "Find more info here",
    },
  },
});

await fastify.register(import("@scalar/fastify-api-reference"), {
  routePrefix: "/meta/docs",
});

await app.register(import("@fastify/swagger-ui"), {
  routePrefix: "/documentation",
  uiConfig: {
    docExpansion: "full",
    deepLinking: false,
  },
  staticCSP: true,
  transformStaticCSP: (header) => header,
  transformSpecification: (swaggerObject, _request, _reply) => {
    return swaggerObject;
  },
  transformSpecificationClone: true,
});

withV1(app);
export type App = typeof app;

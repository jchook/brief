Server
======

Backend API server.


Setup
-----

Make sure you have `docker`, `docker compose`, and `just` installed.

Copy `.env.example` to `.env` and fill out your [`GEMINI_API_KEY`](https://aistudio.google.com/app/apikey).

```sh
# Start all services
just up

# Run database migrations
just db push

# Seed the database (optional)
just seed
```


Helpful Links
-------------

Local Development

- [API V1](http://localhost:3000/)
- [API V1 Docs](http://localhost:3000/meta/docs)
- [Database Admin](http://localhost:8081/)

Core Technologies

- [Docker](https://www.docker.com/)
- [Drizzle ORM](https://orm.drizzle.team/docs)
- [Fastify](https://fastify.dev/)
- [@fastify/swagger](https://github.com/fastify/fastify-swagger)
- [zod](https://zod.dev/)

Google GenAI

- [Google AI Studio](https://aistudio.google.com/plan_information)
- [@google/genai Docs](https://googleapis.github.io/js-genai/main/modules.html)

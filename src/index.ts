import { createTRPCClient, httpLink } from "@trpc/client";
import { resolve } from "node:path";
import { home as defaultHome } from "./projects.ts";
import { daemonSocketDir } from "./service/socket.ts";
import type { router } from "./service/router.ts";

export class Brief {
  /** Native tRPC client, including per-call options such as AbortSignal. */
  readonly rpc;

  /** Connect to the daemon for this Brief home. Project-scoped operations use the given directory. */
  constructor({
    home = defaultHome,
    project = process.env.BRIEF_PROJECT_DIR || process.cwd(),
  } = {}) {
    const unix = resolve(daemonSocketDir(resolve(home)), "daemon.sock");
    const directory = resolve(project);
    this.rpc = createTRPCClient<typeof router>({
      links: [
        httpLink({
          url: "http://localhost/trpc",
          methodOverride: "POST",
          headers: { "x-brief-project": encodeURIComponent(directory) },
          async fetch(url, init) {
            try {
              return await fetch(url, { ...init, unix });
            } catch (cause) {
              throw new Error("Brief daemon is offline. Start it with brief serve.", { cause });
            }
          },
        }),
      ],
    });
  }
}

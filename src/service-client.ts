import { createHash } from "node:crypto";
import { join } from "node:path";
import { home } from "./projects.ts";
import { protocol, type Action, type Input, type Result } from "./service-protocol.ts";

const key = createHash("sha256").update(home).digest("hex").slice(0, 20);
export const socketDir = join("/tmp", `brief-${process.getuid!()}-${key}`);
export const socket = join(socketDir, "daemon.sock");

type EmptyAction = { [A in Action]: {} extends Input<A> ? A : never }[Action];

export function request<A extends EmptyAction>(action: A): Promise<Result<A>>;
export function request<A extends Action>(
  action: A,
  args: Input<NoInfer<A>>,
  project?: string,
): Promise<Result<A>>;
export async function request(
  action: Action,
  args: Record<string, unknown> = {},
  project = process.env.BRIEF_PROJECT_DIR || process.cwd(),
) {
  let response;
  try {
    response = await fetch("http://localhost/request", {
      unix: socket,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, args, project }),
    });
  } catch {
    throw new Error("Brief daemon is offline. Start it with brief serve.");
  }

  const result: unknown = await response.json();
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result && result.error;
    throw new Error(
      typeof message === "string" ? message : `Daemon request failed (HTTP ${response.status}).`,
    );
  }

  return protocol[action].result.parse(result);
}

export const show = (value: unknown) => console.log(JSON.stringify(value, null, 2));

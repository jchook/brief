import { createHash } from "node:crypto";
import { join } from "node:path";
import { home } from "./projects.ts";

const key = createHash("sha256").update(home).digest("hex").slice(0, 20);
export const socketDir = join("/tmp", `brief-${process.getuid!()}-${key}`);
export const socket = join(socketDir, "daemon.sock");

export async function request(
  action: string,
  args: Record<string, unknown> = {},
  project = process.env.BRIEF_PROJECT_DIR || process.cwd()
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
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
export const show = (value: unknown) => console.log(JSON.stringify(value, null, 2));

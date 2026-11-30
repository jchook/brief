import { createHash } from "node:crypto";
import { join } from "node:path";

export function daemonSocketDir(home: string) {
  const key = createHash("sha256").update(home).digest("hex").slice(0, 20);
  return join("/tmp", `brief-${process.getuid!()}-${key}`);
}

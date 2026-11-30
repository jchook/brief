import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const messageFlag = "-m, --message <text:string>";
export const fileFlag = "-F, --file <path:file>";
export const messageHelp = "Supply the message inline.";
export const fileHelp = "Read the message from a file, or - for stdin.";

async function editMessage() {
  const editor = process.env.VISUAL?.trim() || process.env.EDITOR?.trim();
  if (!editor && !process.stdin.isTTY)
    throw new Error("Supply a message with -m or --file, or configure VISUAL or EDITOR.");
  const temp = await mkdtemp(join(tmpdir(), "brief-message-"));
  const path = join(temp, "message.md");
  try {
    await writeFile(path, "", { mode: 0o600 });
    // Editor settings can include arguments such as "code --wait".
    const argv =
      editor && Bun.which(editor)
        ? [editor, path]
        : ["sh", "-c", "exec " + (editor || "vi") + ' "$1"', "brief", path];
    const child = Bun.spawn(argv, {
      stdio: ["inherit", "inherit", "inherit"],
    });
    if ((await child.exited) !== 0) throw new Error("Editor exited unsuccessfully.");
    return await readFile(path, "utf8");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function readMessage(
  positional: string | undefined,
  { message, file }: { message?: string; file?: string },
) {
  if ([positional, message, file].filter((value) => value !== undefined).length > 1)
    throw new Error("Choose one message source: positional text, -m, or --file.");
  let text = positional ?? message;
  if (file !== undefined)
    text = file === "-" ? await Bun.stdin.text() : await readFile(file, "utf8");
  if (text === undefined) text = await editMessage();
  if (!text.trim()) throw new Error("Empty message. Nothing saved.");
  return text.trimEnd();
}

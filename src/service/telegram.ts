import { z } from "zod";
import type { Incoming } from "./threads.ts";
import type { ChannelAdapter } from "./notifications.ts";

const message = z.object({
  chat: z.object({ id: z.int(), type: z.literal("private") }),
  from: z.object({ id: z.int(), is_bot: z.literal(false) }),
  message_id: z.int(),
  reply_to_message: z.object({ message_id: z.int() }),
  text: z.string().trim().min(1),
});

export async function pollReplies(
  receive: (message: Incoming) => void,
  token: string,
  offset: number | undefined,
  signal: AbortSignal,
) {
  const res = await telegramRequest(
    token,
    "getUpdates",
    { offset, timeout: 10, allowed_updates: ["message"] },
    signal,
  );
  if (!res.ok) throw new Error(`Telegram reply polling returned HTTP ${res.status}`);
  const updates = z
    .object({
      ok: z.literal(true),
      result: z.array(
        z.object({
          update_id: z.int(),
          message: z.unknown().optional(),
        }),
      ),
    })
    .parse(await res.json()).result;
  const account = token.split(":")[0];
  for (const update of updates) {
    const parsed = message.safeParse(update.message);
    if (!parsed.success) continue;
    const msg = parsed.data;
    if (msg.from.id !== msg.chat.id) continue;
    const chat = String(msg.chat.id);
    receive({
      sink: "telegram",
      account,
      address: chat,
      parent: String(msg.reply_to_message.message_id),
      remoteId: String(msg.message_id),
      text: msg.text,
    });
  }
  // An empty response has acknowledged the previous batch. After a week of
  // inactivity Telegram may assign the next update a lower ID.
  return updates.length ? updates[updates.length - 1].update_id + 1 : undefined;
}

function telegramRequest(token: string, method: string, body: unknown, signal?: AbortSignal) {
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ?? AbortSignal.timeout(15000),
    redirect: "error",
  });
}

export function telegramAdapter(token: string): ChannelAdapter {
  const account = token.split(":")[0];
  let offset: number | undefined;
  return {
    async send(item) {
      if (item.reply_id && (!item.parent || item.parent_account !== account))
        throw new Error("The root message belongs to a different bot or lacks a receipt.");
      const res = await telegramRequest(token, "sendMessage", {
        chat_id: item.address,
        text: item.body,
        ...(item.reply_id && { reply_parameters: { message_id: Number(item.parent) } }),
      });
      if (!res.ok) return res;
      const data = await res.json();
      if (!data.ok || !Number.isSafeInteger(data.result?.message_id))
        throw new Error("Missing Telegram receipt");
      return { account, messageId: String(data.result.message_id) };
    },
    poll:
      process.env.BRIEF_TELEGRAM_REPLIES === "1"
        ? async (receive, signal) => {
            offset = await pollReplies(receive, token, offset, signal);
          }
        : undefined,
  };
}

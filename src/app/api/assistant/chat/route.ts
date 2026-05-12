import { NextResponse } from "next/server";
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getAnthropic, CHAT_MODEL } from "@/lib/anthropic";
import {
  ASSISTANT_SYSTEM_PROMPT,
  deriveTitle,
  fallbackAnswer,
  windowMessages,
  type ChatMessage,
} from "@/lib/assistant";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  conversationId: z.string().min(1),
  message: z.string().trim().min(1).max(4000),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let parsed;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { conversationId, message } = parsed;

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation || conversation.userId !== session.user.id) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  // Persist the user's message (and set the title from the first one).
  await prisma.message.create({
    data: { conversationId, role: "user", content: message },
  });
  if (conversation.messages.length === 0 || conversation.title === "New conversation") {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { title: deriveTitle(message) },
    });
  }

  const history: ChatMessage[] = windowMessages(
    [
      ...conversation.messages.map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })),
      { role: "user", content: message },
    ],
  );

  const anthropic = getAnthropic();
  const encoder = new TextEncoder();

  // No API key → return the static fallback as a stream so the client behaves identically.
  if (!anthropic) {
    const text = fallbackAnswer(message);
    await prisma.message.create({ data: { conversationId, role: "assistant", content: text } });
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(text));
          controller.close();
        },
      }),
      { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }

  // Cache the (large, unchanging) system prompt, and put a cache breakpoint on
  // the latest message so each turn extends a reusable prefix of the conversation.
  // Cache writes are ~free to set up and turn into big input-token savings on
  // repeat turns within the 5-minute cache window.
  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: ASSISTANT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
  ];
  const messages: Anthropic.MessageParam[] = history.map((m, i) =>
    i === history.length - 1
      ? {
          role: m.role,
          content: [
            { type: "text", text: m.content, cache_control: { type: "ephemeral" } },
          ],
        }
      : { role: m.role, content: m.content },
  );

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        const messageStream = anthropic.messages.stream({
          model: CHAT_MODEL,
          max_tokens: 1500,
          system,
          messages,
        });
        for await (const event of messageStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta" &&
            event.delta.text
          ) {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch (err) {
        const note =
          (full ? "\n\n" : "") +
          "⚠️ Sorry — I hit an error generating that response. Please try again.";
        full += note;
        controller.enqueue(encoder.encode(note));
        console.error("assistant stream error", err);
      } finally {
        if (full.trim()) {
          await prisma.message.create({
            data: { conversationId, role: "assistant", content: full },
          });
        }
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

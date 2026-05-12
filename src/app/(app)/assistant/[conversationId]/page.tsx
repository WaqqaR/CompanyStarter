import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChatPanel } from "./chat-panel";

export const metadata: Metadata = { title: "Assistant" };

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ ask?: string }>;
}) {
  const user = await requireUser();
  const { conversationId } = await params;
  const { ask } = await searchParams;

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation || conversation.userId !== user.id) {
    redirect("/assistant");
  }

  const initialMessages = conversation.messages.map((m) => ({
    id: m.id,
    role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: m.content,
  }));

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/assistant"
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
          >
            <ChevronLeft className="h-4 w-4" /> All conversations
          </Link>
          <h1 className="mt-1 truncate text-xl font-semibold text-slate-900">{conversation.title}</h1>
        </div>
      </div>

      <ChatPanel
        conversationId={conversation.id}
        initialMessages={initialMessages}
        autoAsk={initialMessages.length === 0 ? ask : undefined}
      />
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import { Bot, MessageSquarePlus, Sparkles, Trash2, AlertTriangle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/anthropic";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SUGGESTED_PROMPTS } from "@/lib/assistant";
import { formatDate } from "@/lib/utils";
import { newConversationAction, deleteConversationAction } from "./actions";

export const metadata: Metadata = { title: "AI assistant" };

export default async function AssistantPage() {
  const user = await requireUser();
  const conversations = await prisma.conversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });

  return (
    <div>
      <PageHeader
        title="AI assistant"
        description="Answers on Companies House and HMRC matters for your limited company."
        actions={
          <form action={newConversationAction}>
            <Button type="submit">
              <MessageSquarePlus className="h-4 w-4" />
              New conversation
            </Button>
          </form>
        }
      />

      {!aiEnabled && (
        <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            No <code className="rounded bg-amber-100 px-1">ANTHROPIC_API_KEY</code> configured — the
            assistant will reply with GOV.UK pointers until you add one. Everything else still works.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Suggestions */}
        <Card>
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-brand-600" /> Try asking
            </h2>
            <div className="mt-4 space-y-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <form key={p} action={newConversationAction}>
                  <input type="hidden" name="prompt" value={p} />
                  <button
                    type="submit"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                  >
                    {p}
                  </button>
                </form>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* History */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-base font-semibold text-slate-900">Your conversations</h2>
            {conversations.length === 0 ? (
              <div className="mt-6 flex flex-col items-center gap-2 py-6 text-center text-sm text-slate-500">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-400">
                  <Bot className="h-5 w-5" />
                </span>
                Nothing here yet — start a conversation or pick a suggestion.
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {conversations.map((c) => {
                  const last = c.messages[0];
                  return (
                    <li key={c.id} className="flex items-center gap-3 py-3">
                      <Link href={`/assistant/${c.id}`} className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{c.title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {last ? last.content.replace(/\s+/g, " ").slice(0, 90) : "No messages yet"}
                        </p>
                      </Link>
                      <span className="shrink-0 text-xs text-slate-400">{formatDate(c.updatedAt)}</span>
                      <form action={deleteConversationAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <button
                          type="submit"
                          title="Delete conversation"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

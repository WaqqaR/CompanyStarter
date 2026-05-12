"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function newConversationAction(formData: FormData) {
  const user = await requireUser();
  const seed = String(formData.get("prompt") ?? "").trim();
  const convo = await prisma.conversation.create({
    data: { userId: user.id, title: "New conversation" },
  });
  const qs = seed ? `?ask=${encodeURIComponent(seed)}` : "";
  redirect(`/assistant/${convo.id}${qs}`);
}

export async function deleteConversationAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const convo = await prisma.conversation.findUnique({ where: { id } });
  if (convo && convo.userId === user.id) {
    await prisma.conversation.delete({ where: { id } });
  }
  revalidatePath("/assistant");
  redirect("/assistant");
}

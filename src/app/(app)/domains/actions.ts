"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { isValidSld, parseTld, priceFor, registerDomain } from "@/lib/domains";

export async function searchAction(formData: FormData) {
  const q = String(formData.get("q") ?? "").trim();
  redirect(`/domains?q=${encodeURIComponent(q)}`);
}

const purchaseSchema = z.object({
  domain: z.string().trim().min(3),
  tld: z.string().trim().min(1),
  years: z.coerce.number().int().min(1).max(10).default(1),
  premium: z
    .union([z.literal("1"), z.literal("0"), z.literal("true"), z.literal("false"), z.null()])
    .optional(),
});

export async function purchaseDomainAction(formData: FormData) {
  const user = await requireUser();
  const parsed = purchaseSchema.safeParse({
    domain: formData.get("domain"),
    tld: formData.get("tld"),
    years: formData.get("years") ?? 1,
    premium: formData.get("premium"),
  });
  if (!parsed.success) redirect("/domains?error=invalid");

  const tld = parseTld(parsed.data.tld);
  if (!tld) redirect("/domains?error=invalid");

  const sld = parsed.data.domain.toLowerCase().endsWith(`.${tld}`)
    ? parsed.data.domain.slice(0, -(`.${tld}`.length))
    : parsed.data.domain;
  if (!isValidSld(sld.toLowerCase())) redirect("/domains?error=invalid");

  const fullDomain = `${sld.toLowerCase()}.${tld}`;
  const already = await prisma.domainPurchase.findFirst({
    where: { userId: user.id, domain: fullDomain },
  });
  if (already) redirect(`/domains?error=owned&q=${encodeURIComponent(sld)}`);

  const premium =
    parsed.data.premium === "1" || parsed.data.premium === "true";
  const perYear = priceFor(tld, premium);

  const result = await registerDomain(fullDomain, parsed.data.years);
  if (!result.ok) redirect(`/domains?error=failed&q=${encodeURIComponent(sld)}`);

  await prisma.domainPurchase.create({
    data: {
      userId: user.id,
      domain: fullDomain,
      pricePence: perYear * parsed.data.years,
      years: parsed.data.years,
      status: "registered",
    },
  });
  revalidatePath("/domains");
  revalidatePath("/dashboard");
  redirect(`/domains?registered=${encodeURIComponent(fullDomain)}`);
}

export async function releaseDomainAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const dp = await prisma.domainPurchase.findUnique({ where: { id } });
  if (dp && dp.userId === user.id) {
    await prisma.domainPurchase.delete({ where: { id } });
  }
  revalidatePath("/domains");
  redirect("/domains");
}

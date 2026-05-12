"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { checkCompanyName, normaliseCompanyName, SIC_CODES } from "@/lib/companies-house";
import {
  STEP,
  STEP_COUNT,
  type Director,
  type Shareholder,
  type WizardActionState,
} from "@/lib/company-wizard";
import {
  isIdDocumentType,
  verifyIdentity,
  type IdDocumentType,
  type KycData,
} from "@/lib/kyc";
import {
  ACCEPTED_RECEIPT_MIME,
  MAX_RECEIPT_BYTES,
  extensionForMime,
  saveFile,
} from "@/lib/storage";
import { parsePence } from "@/lib/utils";

async function getOwnedFormation(formationId: string, userId: string) {
  const formation = await prisma.companyFormation.findUnique({ where: { id: formationId } });
  if (!formation || formation.userId !== userId) {
    redirect("/company");
  }
  return formation;
}

/** Reach at least `step` (0-indexed) so the wizard nav unlocks it. */
function advancedStep(current: number, completedStep: number) {
  return Math.min(STEP_COUNT - 1, Math.max(current, completedStep + 1));
}

const fieldErrorsOf = (error: z.ZodError): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !out[key]) out[key] = issue.message;
  }
  return out;
};

// --- start / reset --------------------------------------------------------

export async function startFormationAction() {
  const user = await requireUser();
  // Reuse an existing untouched draft so repeated clicks don't pile up empties.
  const blankDraft = await prisma.companyFormation.findFirst({
    where: { userId: user.id, status: "draft", proposedName: "", currentStep: 0 },
    orderBy: { updatedAt: "desc" },
  });
  const formation =
    blankDraft ??
    (await prisma.companyFormation.create({
      data: { userId: user.id, proposedName: "", currentStep: 0 },
    }));
  revalidatePath("/company");
  redirect(`/company/wizard?id=${formation.id}&step=0`);
}

export async function deleteFormationAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("formationId") ?? "");
  const formation = await prisma.companyFormation.findUnique({ where: { id } });
  if (formation && formation.userId === user.id) {
    await prisma.companyFormation.delete({ where: { id } });
  }
  revalidatePath("/company");
  redirect("/company");
}

// --- step 0: name ---------------------------------------------------------

export async function saveNameStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const intent = String(formData.get("intent") ?? "continue");
  const rawName = String(formData.get("proposedName") ?? "");
  const name = normaliseCompanyName(rawName);
  if (!name) return { fieldErrors: { proposedName: "Enter a proposed company name." } };

  const result = await checkCompanyName(name);

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      proposedName: name,
      nameAvailable: result.available,
      currentStep: result.available ? advancedStep(formation.currentStep, 0) : formation.currentStep,
    },
  });

  if (!result.available) {
    return { error: result.reason ?? "That name isn't available." };
  }
  if (intent === "check") {
    redirect(`/company/wizard?id=${formationId}&step=0&checked=1`);
  }
  redirect(`/company/wizard?id=${formationId}&step=1`);
}

// --- step 1: registered office -------------------------------------------

const officeSchema = z.object({
  line1: z.string().trim().min(1, "Enter the first line of the address."),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(1, "Enter the town or city."),
  postcode: z
    .string()
    .trim()
    .min(5, "Enter a valid UK postcode.")
    .regex(/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, "Enter a valid UK postcode."),
});

export async function saveOfficeStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const parsed = officeSchema.safeParse({
    line1: formData.get("line1"),
    line2: formData.get("line2"),
    city: formData.get("city"),
    postcode: formData.get("postcode"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      registeredOfficeLine1: parsed.data.line1,
      registeredOfficeLine2: parsed.data.line2 || null,
      registeredOfficeCity: parsed.data.city,
      registeredOfficePostcode: parsed.data.postcode.toUpperCase(),
      currentStep: advancedStep(formation.currentStep, 1),
    },
  });
  redirect(`/company/wizard?id=${formationId}&step=2`);
}

// --- step 2: director -----------------------------------------------------

const directorSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the director's full name."),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date of birth.")
    .refine((v) => {
      const d = new Date(v);
      const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
      return age >= 16 && age < 120;
    }, "A director must be at least 16 years old."),
  nationality: z.string().trim().min(1, "Enter a nationality."),
  occupation: z.string().trim().min(1, "Enter an occupation."),
  addressLine1: z.string().trim().min(1, "Enter the first line of the address."),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().min(1, "Enter the town or city."),
  postcode: z.string().trim().min(3, "Enter a postcode."),
});

export async function saveDirectorStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const parsed = directorSchema.safeParse({
    fullName: formData.get("fullName"),
    dateOfBirth: formData.get("dateOfBirth"),
    nationality: formData.get("nationality"),
    occupation: formData.get("occupation"),
    addressLine1: formData.get("addressLine1"),
    addressLine2: formData.get("addressLine2"),
    city: formData.get("city"),
    postcode: formData.get("postcode"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  const director: Director = {
    fullName: parsed.data.fullName,
    dateOfBirth: parsed.data.dateOfBirth,
    nationality: parsed.data.nationality,
    occupation: parsed.data.occupation,
    addressLine1: parsed.data.addressLine1,
    addressLine2: parsed.data.addressLine2 ?? "",
    city: parsed.data.city,
    postcode: parsed.data.postcode.toUpperCase(),
  };

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      directors: [director] as unknown as Prisma.InputJsonValue,
      currentStep: advancedStep(formation.currentStep, 2),
    },
  });
  redirect(`/company/wizard?id=${formationId}&step=3`);
}

// --- step 3: shares -------------------------------------------------------

const sharesSchema = z.object({
  shareholderName: z.string().trim().min(1, "Enter the shareholder's name."),
  numberOfShares: z.coerce.number().int().min(1, "Issue at least one share.").max(10_000_000),
  nominalValue: z.string().trim().min(1, "Enter a nominal value per share."),
});

export async function saveSharesStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const parsed = sharesSchema.safeParse({
    shareholderName: formData.get("shareholderName"),
    numberOfShares: formData.get("numberOfShares"),
    nominalValue: formData.get("nominalValue"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  const perSharePence = parsePence(parsed.data.nominalValue);
  if (perSharePence <= 0) {
    return { fieldErrors: { nominalValue: "Nominal value must be greater than zero." } };
  }
  const shareholders: Shareholder[] = [
    { fullName: parsed.data.shareholderName, shares: parsed.data.numberOfShares },
  ];

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      shareholders: shareholders as unknown as Prisma.InputJsonValue,
      shareCapital: perSharePence * parsed.data.numberOfShares,
      currentStep: advancedStep(formation.currentStep, 3),
    },
  });
  redirect(`/company/wizard?id=${formationId}&step=4`);
}

// --- step 4: activities (SIC) --------------------------------------------

export async function saveActivitiesStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const valid = new Set(SIC_CODES.map((s) => s.code));
  const selected = formData.getAll("sic").map(String).filter((c) => valid.has(c));
  if (selected.length === 0) return { error: "Pick at least one SIC code." };
  if (selected.length > 4) return { error: "You can choose up to 4 SIC codes." };

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      sicCodes: selected.join(","),
      currentStep: advancedStep(formation.currentStep, STEP.activities),
    },
  });
  redirect(`/company/wizard?id=${formationId}&step=${STEP.identity}`);
}

// --- step 5: identity verification (KYC / AML) ---------------------------

export async function saveIdentityStep(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  const documentType = String(formData.get("documentType") ?? "").trim();
  if (!isIdDocumentType(documentType)) {
    return { fieldErrors: { documentType: "Choose a document type." } };
  }
  const docType: IdDocumentType = documentType;

  const applicantName = String(formData.get("applicantName") ?? "").trim();
  const documentNumber = String(formData.get("documentNumber") ?? "").trim();
  const documentExpiry = String(formData.get("documentExpiry") ?? "").trim();
  const consent = ["on", "true", "1"].includes(String(formData.get("consent") ?? ""));

  const fieldErrors: Record<string, string> = {};
  if (!applicantName) fieldErrors.applicantName = "Enter the applicant's full legal name.";
  if (!documentNumber) fieldErrors.documentNumber = "Enter the document number.";
  if (documentExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(documentExpiry)) {
    fieldErrors.documentExpiry = "Enter a valid expiry date (or leave blank).";
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
  if (!consent) return { error: "Please confirm the declaration to continue." };

  // Optional: a copy of the ID document.
  let documentKey: string | null = null;
  let documentFileName: string | null = null;
  const file = formData.get("identityDocument");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_RECEIPT_BYTES) {
      return { error: `That file is too large (max ${Math.round(MAX_RECEIPT_BYTES / (1024 * 1024))} MB).` };
    }
    const mime = file.type || "application/octet-stream";
    if (!ACCEPTED_RECEIPT_MIME.includes(mime)) {
      return { error: "Upload a JPG, PNG, WEBP, HEIC or PDF." };
    }
    const ext = extensionForMime(mime);
    documentKey = `kyc/${user.id}/${formationId}.${ext}`;
    documentFileName = file.name || `identity.${ext}`;
    await saveFile(documentKey, Buffer.from(await file.arrayBuffer()), mime);
  }

  let result;
  try {
    result = await verifyIdentity({ applicantName, documentType: docType, documentNumber });
  } catch (err) {
    console.error("identity verification failed", err);
    return { error: "Couldn't complete the identity check just now. Please try again." };
  }

  const kycData: KycData = {
    applicantName,
    documentType: docType,
    documentNumber,
    documentExpiry: documentExpiry || null,
    documentKey,
    documentFileName,
    providerReference: result.reference,
    declaredAt: new Date().toISOString(),
  };

  await prisma.companyFormation.update({
    where: { id: formationId },
    data: {
      kycStatus: result.status,
      kycData: kycData as unknown as Prisma.InputJsonValue,
      kycSubmittedAt: new Date(),
      currentStep: advancedStep(formation.currentStep, STEP.identity),
    },
  });
  redirect(`/company/wizard?id=${formationId}&step=${STEP.review}`);
}

// --- step 6: submit -------------------------------------------------------

export async function submitFormationAction(
  _prev: WizardActionState,
  formData: FormData,
): Promise<WizardActionState> {
  const user = await requireUser();
  const formationId = String(formData.get("formationId") ?? "");
  const formation = await getOwnedFormation(formationId, user.id);

  // Make sure the earlier steps were actually completed.
  const directors = Array.isArray(formation.directors) ? formation.directors : [];
  const missing: string[] = [];
  if (!formation.proposedName) missing.push("company name");
  if (!formation.registeredOfficeLine1) missing.push("registered office");
  if (directors.length === 0) missing.push("a director");
  if (!formation.shareCapital) missing.push("shares");
  if (!formation.sicCodes) missing.push("business activities");
  if (!["verified", "submitted"].includes(formation.kycStatus)) missing.push("identity verification");
  if (missing.length > 0) {
    return { error: `Please complete: ${missing.join(", ")}.` };
  }

  // In production this would call the Companies House incorporation API (you'd
  // need to be a registered ACSP and AML-supervised to do so). Here we simulate
  // acceptance and assign a placeholder company number.
  const companyNumber = String(10_000_000 + Math.floor(Math.random() * 89_999_999));
  await prisma.companyFormation.update({
    where: { id: formationId },
    data: { status: "submitted", companyNumber, currentStep: STEP_COUNT - 1 },
  });
  revalidatePath("/company");
  revalidatePath(`/company/${formationId}`);
  revalidatePath("/dashboard");
  redirect(`/company/${formationId}?submitted=1`);
}

/**
 * Identity verification / KYC.
 *
 * If you operate CompanyStarter as a company formation agent (a TCSP / Companies
 * House ACSP), you must run Customer Due Diligence on the people you act for and
 * verify the identity of directors and PSCs. In production this module would call
 * an IDV provider (Onfido, Persona, Veriff, Yoti, …) or Companies House's identity
 * verification, then poll for the result. Set KYC_PROVIDER + KYC_API_KEY to wire
 * that up. Until then `verifyIdentity` returns a simulated "verified" result so
 * the wizard works end-to-end.
 *
 * This is not legal advice — confirm your obligations with an AML specialist or
 * HMRC's TCSP supervision team before relying on it.
 */

export const kycEnabled = Boolean(process.env.KYC_PROVIDER && process.env.KYC_API_KEY);

export const ID_DOCUMENT_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "driving_licence", label: "UK driving licence" },
  { value: "national_id", label: "National ID card" },
  { value: "biometric_residence_permit", label: "Biometric residence permit" },
] as const;

export type IdDocumentType = (typeof ID_DOCUMENT_TYPES)[number]["value"];

export function isIdDocumentType(v: string): v is IdDocumentType {
  return ID_DOCUMENT_TYPES.some((d) => d.value === v);
}

export function idDocumentLabel(value: string): string {
  return ID_DOCUMENT_TYPES.find((d) => d.value === value)?.label ?? "Identity document";
}

export type KycData = {
  applicantName: string;
  documentType: IdDocumentType;
  documentNumber: string;
  documentExpiry: string | null; // YYYY-MM-DD
  documentKey: string | null; // storage key for an uploaded copy, if any
  documentFileName: string | null;
  providerReference: string | null;
  declaredAt: string; // ISO timestamp
};

export type KycStatus = "pending" | "submitted" | "verified" | "rejected";

export type VerifyResult = {
  status: Extract<KycStatus, "submitted" | "verified" | "rejected">;
  reference: string;
};

/**
 * Run (or simulate) an identity check. With KYC_PROVIDER configured this is where
 * you'd create a check with the provider and return its id; the stub immediately
 * returns a verified result.
 */
export async function verifyIdentity(input: {
  applicantName: string;
  documentType: IdDocumentType;
  documentNumber: string;
}): Promise<VerifyResult> {
  if (kycEnabled) {
    // TODO: call the configured IDV provider's "create check" endpoint here,
    // store the returned id, and treat status as "submitted" until a webhook /
    // poll resolves it to "verified" or "rejected".
    console.info(`[kyc] would create an identity check for "${input.applicantName}" via ${process.env.KYC_PROVIDER}`);
  }
  const reference = `KYC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  return { status: "verified", reference };
}

export function parseKycData(value: unknown): KycData | null {
  if (!value || typeof value !== "object") return null;
  const o = value as Record<string, unknown>;
  if (typeof o.applicantName !== "string" || !o.applicantName) return null;
  const documentType: IdDocumentType =
    typeof o.documentType === "string" && isIdDocumentType(o.documentType) ? o.documentType : "passport";
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    applicantName: o.applicantName,
    documentType,
    documentNumber: typeof o.documentNumber === "string" ? o.documentNumber : "",
    documentExpiry: str(o.documentExpiry),
    documentKey: str(o.documentKey),
    documentFileName: str(o.documentFileName),
    providerReference: str(o.providerReference),
    declaredAt: typeof o.declaredAt === "string" ? o.declaredAt : "",
  };
}

export function kycStatusLabel(status: string): string {
  switch (status) {
    case "verified":
      return "Verified";
    case "submitted":
      return "Submitted — awaiting result";
    case "rejected":
      return "Rejected";
    default:
      return "Not started";
  }
}

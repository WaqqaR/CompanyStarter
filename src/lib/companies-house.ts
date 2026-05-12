/**
 * Companies House helpers.
 *
 * If COMPANIES_HOUSE_API_KEY is set we call the live "search companies" endpoint
 * to see whether the proposed name is already in use. Otherwise we fall back to a
 * local heuristic so the wizard still works end-to-end in development.
 *
 * Live API docs: https://developer.company-information.service.gov.uk/
 */

export type NameCheckResult = {
  name: string;
  available: boolean;
  reason?: string;
  /** Existing companies with a similar name (best-effort). */
  similar: { name: string; companyNumber?: string; status?: string }[];
  source: "companies-house-api" | "local-heuristic";
};

const SENSITIVE_WORDS = [
  "bank",
  "royal",
  "british",
  "england",
  "scotland",
  "wales",
  "government",
  "authority",
  "police",
  "nhs",
  "chartered",
  "trust",
  "assurance",
];

const REQUIRED_SUFFIXES = ["ltd", "limited", "ltd.", "cyf", "cyfyngedig"];

export function normaliseCompanyName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function validateProposedName(raw: string): { ok: boolean; reason?: string } {
  const name = normaliseCompanyName(raw);
  if (name.length < 3) return { ok: false, reason: "Name is too short." };
  if (name.length > 160) return { ok: false, reason: "Name is too long (max 160 characters)." };
  if (!/^[a-z0-9 .,&'()!/\-]+$/i.test(name)) {
    return { ok: false, reason: "Name contains characters that aren't permitted." };
  }
  const lower = name.toLowerCase();
  const hasSuffix = REQUIRED_SUFFIXES.some((s) => lower.endsWith(` ${s}`) || lower.endsWith(s));
  if (!hasSuffix) {
    return { ok: false, reason: 'A private limited company name must end with "Ltd" or "Limited".' };
  }
  const sensitive = SENSITIVE_WORDS.find((w) => new RegExp(`\\b${w}\\b`, "i").test(lower));
  if (sensitive) {
    return {
      ok: false,
      reason: `"${sensitive}" is a sensitive word and needs supporting evidence / prior approval.`,
    };
  }
  return { ok: true };
}

/** Strip the suffix + punctuation to compare "the same name but different ending". */
function nameStem(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(ltd\.?|limited|cyf|cyfyngedig|plc|llp)\b/g, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

export async function checkCompanyName(rawName: string): Promise<NameCheckResult> {
  const name = normaliseCompanyName(rawName);
  const validity = validateProposedName(name);
  if (!validity.ok) {
    return { name, available: false, reason: validity.reason, similar: [], source: "local-heuristic" };
  }

  const apiKey = process.env.COMPANIES_HOUSE_API_KEY;
  if (apiKey) {
    try {
      const res = await fetch(
        `https://api.company-information.service.gov.uk/search/companies?q=${encodeURIComponent(name)}&items_per_page=20`,
        {
          headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}` },
          cache: "no-store",
        },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          items?: { title: string; company_number?: string; company_status?: string }[];
        };
        const items = data.items ?? [];
        const stem = nameStem(name);
        const exact = items.find((i) => nameStem(i.title) === stem && i.company_status !== "dissolved");
        return {
          name,
          available: !exact,
          reason: exact ? `Too similar to an existing company ("${exact.title}").` : undefined,
          similar: items.slice(0, 5).map((i) => ({
            name: i.title,
            companyNumber: i.company_number,
            status: i.company_status,
          })),
          source: "companies-house-api",
        };
      }
    } catch {
      // fall through to heuristic
    }
  }

  // Local heuristic fallback — deterministic so the demo behaves sensibly.
  const stem = nameStem(name);
  const taken = ["acmeconsulting", "northstarmedia", "brightpathsolutions"]; // pretend these exist
  const available = !taken.includes(stem);
  return {
    name,
    available,
    reason: available ? undefined : "A company with a very similar name already exists.",
    similar: available ? [] : [{ name: `${name} (existing)`, status: "active" }],
    source: "local-heuristic",
  };
}

/** A small curated list of SIC (Standard Industrial Classification) codes. */
export const SIC_CODES: { code: string; label: string }[] = [
  { code: "62012", label: "Business and domestic software development" },
  { code: "62020", label: "Information technology consultancy activities" },
  { code: "62090", label: "Other information technology service activities" },
  { code: "63110", label: "Data processing, hosting and related activities" },
  { code: "70229", label: "Management consultancy activities (other than financial)" },
  { code: "71129", label: "Other engineering activities" },
  { code: "73110", label: "Advertising agencies" },
  { code: "74100", label: "Specialised design activities" },
  { code: "74201", label: "Portrait photographic activities" },
  { code: "74909", label: "Other professional, scientific and technical activities n.e.c." },
  { code: "82990", label: "Other business support service activities n.e.c." },
  { code: "85590", label: "Other education n.e.c." },
  { code: "90030", label: "Artistic creation" },
  { code: "96090", label: "Other service activities n.e.c." },
];

export function sicLabel(code: string): string {
  return SIC_CODES.find((s) => s.code === code)?.label ?? "Other activity";
}

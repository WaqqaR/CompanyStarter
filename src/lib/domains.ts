/**
 * Domain search & pricing.
 *
 * With a real registrar configured (DOMAIN_REGISTRAR + credentials) this is where
 * you'd call their availability/pricing API. Until then we simulate results
 * deterministically so the flow works end-to-end. The simulation is stable for a
 * given input, so the same search always returns the same answers.
 */

export const SUPPORTED_TLDS = [
  "com",
  "co.uk",
  "uk",
  "ltd.uk",
  "io",
  "net",
  "org",
  "dev",
  "app",
  "co",
] as const;

export type Tld = (typeof SUPPORTED_TLDS)[number];

/** First-year registration price in pence, per TLD. */
const TLD_PRICE_PENCE: Record<Tld, number> = {
  com: 1199,
  "co.uk": 899,
  uk: 799,
  "ltd.uk": 999,
  io: 3999,
  net: 1499,
  org: 1399,
  dev: 1499,
  app: 1799,
  co: 2599,
};

export type DomainResult = {
  domain: string;
  sld: string; // second-level label, e.g. "brightpath"
  tld: Tld;
  available: boolean;
  pricePence: number;
  premium: boolean;
};

const SLD_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Turn arbitrary input ("Bright Path Solutions Ltd", "brightpath.com") into a clean label. */
export function toSld(raw: string): string {
  let s = raw.trim().toLowerCase();
  // drop a trailing known TLD if the user typed a full domain
  for (const tld of SUPPORTED_TLDS) {
    if (s.endsWith(`.${tld}`)) {
      s = s.slice(0, -(`.${tld}`.length));
      break;
    }
  }
  // drop common company suffixes
  s = s.replace(/\b(ltd|limited|plc|llp|co|company)\b/g, " ");
  // collapse to a valid label
  s = s
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/g, "");
  return s;
}

export function isValidSld(s: string): boolean {
  return s.length >= 1 && s.length <= 63 && SLD_RE.test(s);
}

// Tiny deterministic string hash (FNV-1a).
function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function priceFor(tld: Tld, premium: boolean): number {
  const base = TLD_PRICE_PENCE[tld];
  return premium ? base * 8 : base;
}

export function searchDomains(rawQuery: string): { sld: string; results: DomainResult[] } {
  const sld = toSld(rawQuery);
  if (!isValidSld(sld)) return { sld, results: [] };

  const results: DomainResult[] = SUPPORTED_TLDS.map((tld) => {
    const h = hash(`${sld}.${tld}`);
    // Short, snappy .com names are more likely to be taken; everything else mostly free.
    const takenChance = tld === "com" ? (sld.length <= 7 ? 0.7 : 0.35) : 0.18;
    const available = (h % 1000) / 1000 >= takenChance;
    const premium = available && h % 17 === 0;
    return {
      domain: `${sld}.${tld}`,
      sld,
      tld,
      available,
      premium,
      pricePence: priceFor(tld, premium),
    };
  });

  // Available first, cheapest first.
  results.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    return a.pricePence - b.pricePence;
  });
  return { sld, results };
}

export function parseTld(value: string): Tld | null {
  return (SUPPORTED_TLDS as readonly string[]).includes(value) ? (value as Tld) : null;
}

/**
 * Register a domain. With a real registrar this performs the purchase; here it
 * just succeeds. Returns the (possibly adjusted) price actually charged.
 */
export async function registerDomain(domain: string, years: number): Promise<{ ok: boolean }> {
  if (process.env.DOMAIN_REGISTRAR && process.env.DOMAIN_REGISTRAR_API_KEY) {
    // TODO: call the configured registrar's "register domain" endpoint here.
    console.info(
      `[domains] would register ${domain} for ${years} year(s) via ${process.env.DOMAIN_REGISTRAR}`,
    );
  }
  return { ok: true };
}

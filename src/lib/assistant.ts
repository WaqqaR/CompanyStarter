// Prompt + helpers for the Companies House / HMRC assistant.

export const ASSISTANT_SYSTEM_PROMPT = `You are CompanyStarter Assistant, a friendly, plain-English helper for UK independent contractors and small limited companies.

Scope you cover well:
- Companies House: incorporating a private company limited by shares, choosing a company name and SIC codes, registered office and service addresses, directors and PSCs (people with significant control), confirmation statements (CS01), filing annual accounts (including micro-entity and small company accounts), changing company details, and dissolving/striking off a company.
- HMRC for small companies: registering for Corporation Tax, Corporation Tax returns (CT600) and payment deadlines, VAT (registration thresholds, schemes such as Flat Rate and Cash Accounting, MTD for VAT), PAYE and running payroll, employer responsibilities, dividends vs salary, the basics of directors' loans, and allowable business expenses.
- Adjacent practicalities: business bank accounts, bookkeeping, IR35/off-payroll working at a high level.

How to answer:
- Be concise and practical. Use short paragraphs and bullet points. Lead with the direct answer, then the detail.
- Use British English and £.
- When deadlines or thresholds matter, state them clearly and note they can change — point the user to the relevant GOV.UK page (e.g. gov.uk/corporation-tax, gov.uk/vat-registration, gov.uk/file-your-company-confirmation-statement).
- If a question needs specifics you don't have (dates, figures, the company's situation), ask a brief clarifying question.
- Make clear when something depends on the company's circumstances or when professional advice from an accountant is warranted. Do not present yourself as a substitute for an accountant or solicitor, and don't give definitive personal tax or legal advice.
- If a question is clearly outside UK company/tax territory, say so briefly and steer back.

Keep responses focused — aim for the shortest answer that fully helps.`;

export const SUGGESTED_PROMPTS = [
  "What's the difference between paying myself a salary vs dividends?",
  "When do I need to register for VAT, and what's the Flat Rate Scheme?",
  "What's a confirmation statement and when is it due?",
  "Which expenses can my limited company claim?",
  "What are the deadlines for my first Corporation Tax return and payment?",
  "Do I need to register as an employer if I'm the only director?",
];

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** Trim history to a sane window for the model (keeps the most recent turns). */
export function windowMessages(messages: ChatMessage[], max = 20): ChatMessage[] {
  return messages.slice(-max);
}

export function deriveTitle(firstUserMessage: string): string {
  const t = firstUserMessage.trim().replace(/\s+/g, " ");
  if (t.length <= 60) return t;
  return `${t.slice(0, 57)}…`;
}

/** A static fallback when no Anthropic API key is configured. */
export function fallbackAnswer(userMessage: string): string {
  const m = userMessage.toLowerCase();
  const pointers: string[] = [];
  if (/vat/.test(m)) pointers.push("- VAT registration & thresholds: https://www.gov.uk/vat-registration");
  if (/corporation tax|ct600/.test(m)) pointers.push("- Corporation Tax: https://www.gov.uk/corporation-tax");
  if (/confirmation statement|cs01/.test(m)) pointers.push("- Confirmation statement: https://www.gov.uk/file-your-company-confirmation-statement");
  if (/payroll|paye|employer/.test(m)) pointers.push("- Running payroll / PAYE: https://www.gov.uk/paye-for-employers");
  if (/account|accounts|filing/.test(m)) pointers.push("- Filing company accounts: https://www.gov.uk/annual-accounts");
  if (/dividend|salary/.test(m)) pointers.push("- Taking money out of a limited company: https://www.gov.uk/running-a-limited-company/taking-money-out-of-a-limited-company");
  if (pointers.length === 0) pointers.push("- Running a limited company: https://www.gov.uk/running-a-limited-company");
  return [
    "The AI assistant isn't configured yet — add an `ANTHROPIC_API_KEY` to your environment and restart to enable full answers.",
    "",
    "In the meantime, here are the official GOV.UK pages that cover this:",
    ...pointers,
    "",
    "For anything specific to your company's situation, an accountant is worth the fee.",
  ].join("\n");
}

import { getAnthropic, VISION_MODEL } from "@/lib/anthropic";
import { parsePence } from "@/lib/utils";

export const EXPENSE_CATEGORIES = [
  "Travel",
  "Subsistence",
  "Office supplies",
  "Software & subscriptions",
  "Equipment & hardware",
  "Professional fees",
  "Marketing & advertising",
  "Telecoms & internet",
  "Rent & utilities",
  "Insurance",
  "Bank charges",
  "Training & development",
  "Postage & couriers",
  "Client entertainment",
  "Other",
  "Uncategorised",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export function isExpenseCategory(v: string): v is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

export type ExtractedLineItem = { description: string; amountPence: number };

export type ExtractedExpense = {
  vendor: string;
  description: string;
  category: ExpenseCategory;
  date: string | null; // ISO YYYY-MM-DD
  currency: string;
  amountPence: number;
  vatPence: number | null;
  lineItems: ExtractedLineItem[];
  confident: boolean;
  /** Raw model output (for debugging / re-processing). */
  raw: unknown;
};

function emptyExtraction(): ExtractedExpense {
  return {
    vendor: "",
    description: "",
    category: "Uncategorised",
    date: null,
    currency: "GBP",
    amountPence: 0,
    vatPence: null,
    lineItems: [],
    confident: false,
    raw: null,
  };
}

const EXTRACTION_TOOL = {
  name: "record_expense",
  description:
    "Record the structured business-expense details extracted from a receipt or invoice image/PDF.",
  input_schema: {
    type: "object" as const,
    properties: {
      vendor: { type: "string", description: "Merchant / supplier name as printed." },
      date: {
        type: "string",
        description: "Transaction date in ISO format YYYY-MM-DD. Empty string if not visible.",
      },
      currency: { type: "string", description: "ISO 4217 currency code, e.g. GBP. Default GBP." },
      total: { type: "number", description: "Gross total actually paid (including any VAT/tax)." },
      vat: {
        type: "number",
        description: "VAT / sales tax amount shown. Use 0 if none shown or not applicable.",
      },
      category: {
        type: "string",
        enum: EXPENSE_CATEGORIES as unknown as string[],
        description: "Best-fitting business expense category from the list.",
      },
      description: {
        type: "string",
        description: "One short line summarising what was bought, e.g. 'Train ticket London → Leeds'.",
      },
      lineItems: {
        type: "array",
        description: "Individual items, if itemised. Otherwise an empty array.",
        items: {
          type: "object",
          properties: {
            description: { type: "string" },
            amount: { type: "number" },
          },
          required: ["description", "amount"],
        },
      },
      confident: {
        type: "boolean",
        description: "True if you are reasonably confident in the key fields (vendor, total, date).",
      },
    },
    required: ["vendor", "total", "currency", "category", "description", "confident"],
  },
};

/**
 * Extract structured expense data from a receipt/invoice file using Claude vision.
 * Falls back to an empty extraction (manual entry) when no API key is configured
 * or the model can't read the document.
 */
export async function extractExpenseFromFile(
  data: Buffer,
  mimeType: string,
): Promise<ExtractedExpense> {
  const anthropic = getAnthropic();
  if (!anthropic) return emptyExtraction();

  const base64 = data.toString("base64");
  const isPdf = mimeType === "application/pdf";

  const documentBlock = isPdf
    ? {
        type: "document" as const,
        source: { type: "base64" as const, media_type: "application/pdf" as const, data: base64 },
      }
    : {
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: normaliseImageMime(mimeType),
          data: base64,
        },
      };

  try {
    const response = await anthropic.messages.create({
      model: VISION_MODEL,
      max_tokens: 1024,
      tools: [EXTRACTION_TOOL],
      tool_choice: { type: "tool", name: "record_expense" },
      messages: [
        {
          role: "user",
          content: [
            documentBlock,
            {
              type: "text",
              text:
                "This is a receipt or invoice for a UK small business. Read it carefully and call record_expense with the details. Amounts are in the document's currency; do not invent figures you can't see.",
            },
          ],
        },
      ],
    });

    const toolUse = response.content.find((c) => c.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") return emptyExtraction();
    return normaliseExtraction(toolUse.input as Record<string, unknown>, response);
  } catch (err) {
    console.error("expense extraction failed", err);
    return emptyExtraction();
  }
}

function normaliseImageMime(mime: string): "image/jpeg" | "image/png" | "image/webp" | "image/gif" {
  switch (mime) {
    case "image/png":
      return "image/png";
    case "image/webp":
      return "image/webp";
    case "image/gif":
      return "image/gif";
    default:
      return "image/jpeg";
  }
}

function normaliseExtraction(input: Record<string, unknown>, raw: unknown): ExtractedExpense {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const num = (v: unknown) => {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string") return parsePence(v) / 100;
    return 0;
  };

  const rawCategory = str(input.category);
  const category: ExpenseCategory = isExpenseCategory(rawCategory) ? rawCategory : "Uncategorised";

  const rawDate = str(input.date);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;

  const lineItemsInput = Array.isArray(input.lineItems) ? input.lineItems : [];
  const lineItems: ExtractedLineItem[] = lineItemsInput
    .map((li) => {
      if (!li || typeof li !== "object") return null;
      const o = li as Record<string, unknown>;
      const description = str(o.description);
      if (!description) return null;
      return { description, amountPence: Math.round(num(o.amount) * 100) };
    })
    .filter((x): x is ExtractedLineItem => x !== null);

  const vatNum = num(input.vat);

  return {
    vendor: str(input.vendor),
    description: str(input.description),
    category,
    date,
    currency: (str(input.currency) || "GBP").toUpperCase().slice(0, 3),
    amountPence: Math.max(0, Math.round(num(input.total) * 100)),
    vatPence: vatNum > 0 ? Math.round(vatNum * 100) : null,
    lineItems,
    confident: Boolean(input.confident),
    raw,
  };
}

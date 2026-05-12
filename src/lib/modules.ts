import {
  Building2,
  Globe,
  MessagesSquare,
  ReceiptText,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

export type AppModule = {
  key: string;
  href: string;
  title: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
};

export const DASHBOARD_NAV: { href: string; title: string; icon: LucideIcon }[] = [
  { href: "/dashboard", title: "Dashboard", icon: LayoutDashboard },
];

export const MODULES: AppModule[] = [
  {
    key: "company",
    href: "/company",
    title: "Company formation",
    tagline: "Set up your Ltd",
    description:
      "A guided wizard to register a UK limited company — name check, registered office, directors, shareholders and SIC codes.",
    icon: Building2,
  },
  {
    key: "domains",
    href: "/domains",
    title: "Domains",
    tagline: "Find & buy a domain",
    description:
      "Search domain availability, compare prices and register the perfect name for your new company.",
    icon: Globe,
  },
  {
    key: "assistant",
    href: "/assistant",
    title: "AI assistant",
    tagline: "Companies House & HMRC help",
    description:
      "Ask anything about company filings, Corporation Tax, VAT, PAYE, confirmation statements and more.",
    icon: MessagesSquare,
  },
  {
    key: "expenses",
    href: "/expenses",
    title: "Expenses",
    tagline: "Receipts in, sorted",
    description:
      "Upload receipts and invoices — they're read automatically, the data extracted and each expense categorised.",
    icon: ReceiptText,
  },
];

export const NAV_ITEMS = [...DASHBOARD_NAV, ...MODULES.map((m) => ({ href: m.href, title: m.title, icon: m.icon }))];

export function moduleByKey(key: string) {
  return MODULES.find((m) => m.key === key);
}

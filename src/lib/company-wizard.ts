// Shared types & step metadata for the company formation wizard.

export const WIZARD_STEPS = [
  { key: "name", title: "Company name", blurb: "Choose a name and check it's available." },
  { key: "office", title: "Registered office", blurb: "The official address on the public register." },
  { key: "director", title: "Director", blurb: "At least one director is required." },
  { key: "shares", title: "Shares", blurb: "Set your share capital and shareholders." },
  { key: "activities", title: "Business activities", blurb: "Pick SIC codes describing what you do." },
  { key: "review", title: "Review & submit", blurb: "Check everything and submit your incorporation." },
] as const;

export const STEP_COUNT = WIZARD_STEPS.length;

export type Director = {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  nationality: string;
  occupation: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
};

export type Shareholder = {
  fullName: string;
  shares: number;
};

export function parseDirectors(value: unknown): Director[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (d): d is Director => !!d && typeof d === "object" && typeof (d as Director).fullName === "string",
  );
}

export function parseShareholders(value: unknown): Shareholder[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (s): s is Shareholder => !!s && typeof s === "object" && typeof (s as Shareholder).fullName === "string",
  );
}

export type WizardActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

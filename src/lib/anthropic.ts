import Anthropic from "@anthropic-ai/sdk";

/** Whether an Anthropic API key is configured. When false, AI features fall back to stubs. */
export const aiEnabled = Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;

/** Returns a singleton Anthropic client, or null if no API key is set. */
export function getAnthropic(): Anthropic | null {
  if (!aiEnabled) return null;
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  }
  return client;
}

// Sensible, cost-effective defaults. Override per-deployment via env if you want
// a smaller/cheaper model (e.g. claude-haiku-4-5) or a larger one (claude-opus-4-7).
export const CHAT_MODEL = process.env.ANTHROPIC_CHAT_MODEL || "claude-sonnet-4-6";
export const VISION_MODEL = process.env.ANTHROPIC_VISION_MODEL || "claude-sonnet-4-6";

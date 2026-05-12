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

export const CHAT_MODEL = process.env.ANTHROPIC_CHAT_MODEL || "claude-opus-4-7";
export const VISION_MODEL = process.env.ANTHROPIC_VISION_MODEL || "claude-opus-4-7";

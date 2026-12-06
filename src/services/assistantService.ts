import { resolveApiBaseUrl } from "@/src/apiBaseUrl";
import { fetchWithTimeout } from "@/src/fetchWithTimeout";
import type { AppLang } from "@/src/services/serviceCardsService";

export type SynaRole = "user" | "assistant";
export type SynaMessage = { role: SynaRole; text: string };
// The next step Syna offers under an answer.
export type SynaCta = "none" | "quote" | "contact" | "services" | "siteCheck";

export type SynaAnswer =
  // declined: she turned the question down, as it isn't about SynelWeb.
  // brief: her summary of what the visitor needs, for the quote card in the
  // chat ("" when she offers no quote).
  | { kind: "reply"; reply: string; cta: SynaCta; declined: boolean; brief: string }
  // No answer now (Gemini out of quota or failing, network trouble).
  | { kind: "failed" }
  // Too many questions in a row from this visitor.
  | { kind: "busy" }
  // The conversation is longer than the backend accepts: start a new one.
  | { kind: "tooLong" };

// The backend accepts at most this many messages (questions and answers).
export const MAX_SYNA_MESSAGES = 12;
export const MAX_SYNA_QUESTION = 500;
// Gemini's models and fallbacks get up to 50 s on the backend.
const TIMEOUT_MS = 60_000;
const CTAS: readonly SynaCta[] = ["none", "quote", "contact", "services", "siteCheck"];

// Syna's answer to the last question of the conversation. Nothing is stored
// on the server: the whole (short) conversation goes with every question.
export async function askSyna(messages: SynaMessage[], lang: AppLang): Promise<SynaAnswer> {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${resolveApiBaseUrl()}/api/assistant/chat/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ lang, messages }),
      },
      TIMEOUT_MS
    );
  } catch {
    return { kind: "failed" };
  }
  if (response.status === 429) return { kind: "busy" };
  try {
    const data = (await response.json()) as {
      reply?: unknown;
      cta?: unknown;
      declined?: unknown;
      brief?: unknown;
      error?: unknown;
    };
    if (response.status === 400 && data.error === "too_long") return { kind: "tooLong" };
    if (!response.ok || typeof data.reply !== "string" || !data.reply.trim()) {
      return { kind: "failed" };
    }
    const cta = CTAS.includes(data.cta as SynaCta) ? (data.cta as SynaCta) : "none";
    const brief =
      cta === "quote" && typeof data.brief === "string" ? data.brief.trim().slice(0, 600) : "";
    return {
      kind: "reply",
      reply: data.reply.trim(),
      cta,
      declined: data.declined === true,
      brief,
    };
  } catch {
    return { kind: "failed" };
  }
}

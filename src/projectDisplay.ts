import { isTechnologyLogoName, type TechnologyLogoName } from "@/components/TechnologyLogo";

type ScoreItem = { label: string; value: number };

// The stack items we have a logo for (the rest would render without one).
export function knownStack(stack: Array<{ name: string; logo: string }>) {
  return stack.filter((item): item is { name: string; logo: TechnologyLogoName } =>
    isTechnologyLogoName(item.logo)
  );
}

// The rounded average of the Lighthouse scores, or null without any.
export function averageScore(scores: ScoreItem[]): number | null {
  const values = scores.map((item) => item.value).filter((value) => Number.isFinite(value));
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

// A description as paragraphs: its own line breaks when it has them,
// otherwise a new paragraph every few sentences so a long text is readable.
export function toParagraphs(text: string, sentencesPerParagraph = 3): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (/\n/.test(clean)) {
    return clean
      .split(/\n+/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  const sentences = clean.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [clean];
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += sentencesPerParagraph) {
    paragraphs.push(
      sentences
        .slice(i, i + sentencesPerParagraph)
        .join("")
        .trim()
    );
  }
  return paragraphs;
}

// A service card's description, as typed in the CRM: lines starting with
// "- " (or "• ", "* ", "✓ ") become a checklist. Text before the list is a
// short intro, text after it the details behind the card's "More" button.
// Without such lines the description stays one paragraph, as before.

export type ServiceDescription = {
  intro: string;
  bullets: string[];
  details: string;
};

const BULLET = /^\s*(?:[-•*✓✔]\s+)(.+)$/;

const joinLines = (lines: string[]) =>
  lines
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export function parseServiceDescription(description: string): ServiceDescription {
  const lines = description.replace(/\r\n?/g, "\n").split("\n");
  const first = lines.findIndex((line) => BULLET.test(line));
  if (first === -1) return { intro: description.trim(), bullets: [], details: "" };

  // The list runs until the first non-empty line that is not a bullet.
  let end = first;
  const bullets: string[] = [];
  while (end < lines.length) {
    const match = BULLET.exec(lines[end]);
    if (match) bullets.push(match[1].trim());
    else if (lines[end].trim() !== "") break;
    end += 1;
  }
  return {
    intro: joinLines(lines.slice(0, first)),
    bullets,
    details: joinLines(lines.slice(end)),
  };
}

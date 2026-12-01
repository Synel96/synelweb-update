import { describe, expect, it } from "vitest";
import { parseServiceDescription } from "./serviceDescription";

describe("parseServiceDescription", () => {
  it("leaves a plain description as one paragraph", () => {
    expect(parseServiceDescription("  Gyors, mobilbarát weboldal.  ")).toEqual({
      intro: "Gyors, mobilbarát weboldal.",
      bullets: [],
      details: "",
    });
  });

  it("splits intro, checklist and details", () => {
    const text = [
      "Kisvállalkozásoknak.",
      "",
      "- Akár 5 aloldal",
      "• SEO-szövegezés az alapárban",
      "",
      "✓ Átadás 2–3 héten belül",
      "",
      "A részletekről egyeztetünk.",
      "Második sor.",
    ].join("\r\n");
    expect(parseServiceDescription(text)).toEqual({
      intro: "Kisvállalkozásoknak.",
      bullets: ["Akár 5 aloldal", "SEO-szövegezés az alapárban", "Átadás 2–3 héten belül"],
      details: "A részletekről egyeztetünk.\nMásodik sor.",
    });
  });

  it("works with only a list", () => {
    expect(parseServiceDescription("- Egy\n- Kettő")).toEqual({
      intro: "",
      bullets: ["Egy", "Kettő"],
      details: "",
    });
  });

  it("does not treat a hyphen inside a sentence or without a space as a bullet", () => {
    expect(parseServiceDescription("Weboldal - gyorsan.\n-nincs szóköz").bullets).toEqual([]);
  });
});

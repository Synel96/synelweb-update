import { describe, expect, it } from "vitest";
import { averageScore, knownStack, toParagraphs } from "./projectDisplay";

describe("averageScore", () => {
  it("rounds the average and is null without scores", () => {
    expect(
      averageScore([
        { label: "performance", value: 97 },
        { label: "seo", value: 100 },
      ])
    ).toBe(99);
    expect(averageScore([])).toBeNull();
  });
});

describe("knownStack", () => {
  it("drops items without a logo", () => {
    expect(
      knownStack([
        { name: "React", logo: "react" },
        { name: "Cobol", logo: "cobol" },
      ]).map((item) => item.name)
    ).toEqual(["React"]);
  });
});

describe("toParagraphs", () => {
  it("splits on line breaks when there are any", () => {
    expect(toParagraphs("Egy.\n\nKettő.")).toEqual(["Egy.", "Kettő."]);
  });

  it("groups sentences otherwise", () => {
    expect(toParagraphs("A. B. C. D.", 2)).toEqual(["A. B.", "C. D."]);
    expect(toParagraphs("")).toEqual([]);
  });
});

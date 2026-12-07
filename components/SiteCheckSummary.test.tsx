import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithI18n } from "../test/render";
import { SiteCheckSummary } from "./SiteCheckSummary";
import { siteCheckAnchorId } from "@/src/siteCheckAnchors";
import type { SiteCheckSummary as Summary } from "@/src/services/siteCheckService";

const SUMMARY: Summary = {
  summary: "Az oldal lassú, és sütifigyelmeztetés nélkül követi a látogatókat.",
  actions: [
    { title: "Tegyél ki sütibannert", why: "Bírság.", effort: "small", refs: ["privacy.consent"] },
    { title: "Gyorsítsd az oldalt", why: "Ügyfelek.", effort: "large", refs: ["tech.pageWeight"] },
    { title: "Javítsd a címet", why: "Google.", effort: "medium", refs: ["seo.title"] },
  ],
};

describe("SiteCheckSummary", () => {
  it("shows a skeleton while the summary is written", async () => {
    await renderWithI18n(<SiteCheckSummary summary={null} loading />);

    expect(screen.getByText("Összefoglaló készül…")).toBeInTheDocument();
  });

  it("shows nothing when there is no summary", async () => {
    const { container } = await renderWithI18n(<SiteCheckSummary summary={null} loading={false} />);

    expect(container.querySelector("section")).toBeNull();
    expect(screen.queryByText("Syna")).toBeNull();
  });

  it("shows the summary in paragraphs and what to change for each action", async () => {
    const detailed: Summary = {
      summary: "Gyors oldal.\n\nJó a SEO.\n\nHiányzik a sütibanner.",
      actions: [
        {
          title: "Tegyél ki sütibannert",
          why: "Bírság.",
          how: "Kérj hozzájárulást a mérőkódok előtt.",
          effort: "small",
          refs: ["privacy.consent"],
        },
      ],
    };
    const { container } = await renderWithI18n(
      <SiteCheckSummary summary={detailed} loading={false} />
    );

    expect(screen.getByText("Gyors oldal.").tagName).toBe("P");
    expect(screen.getByText("Hiányzik a sütibanner.")).toBeInTheDocument();
    expect(container.querySelectorAll("section p").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("Hogyan:")).toBeInTheDocument();
    expect(screen.getByText("Kérj hozzájárulást a mérőkódok előtt.")).toBeInTheDocument();
  });

  it("types the messages one by one, then shows them at once next time", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const view = await renderWithI18n(
        <SiteCheckSummary summary={SUMMARY} loading={false} animate />
      );
      expect(screen.queryByText(SUMMARY.summary)).toBeNull();

      // Each message waits for the one before it.
      for (let step = 0; step < 10; step += 1) {
        await act(() => vi.advanceTimersByTimeAsync(2_000));
      }
      expect(screen.getByText(SUMMARY.summary)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Javítsd a címet/ })).toBeInTheDocument();

      // Switching tabs back: already typed, so no waiting.
      view.unmount();
      await renderWithI18n(<SiteCheckSummary summary={SUMMARY} loading={false} animate />);
      expect(screen.getByText(SUMMARY.summary)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("says so when no summary could be written", async () => {
    await renderWithI18n(<SiteCheckSummary summary={null} loading={false} failed />);

    // Syna says so herself.
    expect(screen.getByText(/Most nem sikerült AI-összefoglalót készíteni/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Syna" })).toBeInTheDocument();
  });

  it("shows the summary, the numbered actions in order with their effort and the AI note", async () => {
    const { container } = await renderWithI18n(
      <SiteCheckSummary summary={SUMMARY} loading={false} />
    );

    expect(screen.getByRole("heading", { name: "Syna" })).toBeInTheDocument();
    expect(screen.getByText(SUMMARY.summary)).toBeInTheDocument();
    const items = within(screen.getByRole("log")).getAllByRole("button");
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^1Tegyél ki sütibannertKis munka/),
      expect.stringMatching(/^2Gyorsítsd az oldaltNagy munka/),
      expect.stringMatching(/^3Javítsd a címetKözepes munka/),
    ]);
    expect(
      screen.getByText("AI-összefoglaló – a részletes, mért eredmények lent.")
    ).toBeInTheDocument();
    expect(container.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it("labels a possible fine and a ranking risk", async () => {
    await renderWithI18n(
      <SiteCheckSummary
        summary={{
          summary: "Hiányzik az impresszum.",
          actions: [
            {
              title: "Pótold az impresszumot",
              why: "Bírság.",
              effort: "small",
              risk: "legal",
              refs: ["privacy.imprint"],
            },
            {
              title: "Adj hozzá strukturált adatot",
              why: "Kattintások.",
              effort: "medium",
              risk: "ranking",
              refs: ["seo.structuredData"],
            },
          ],
        }}
        loading={false}
      />
    );
    const items = within(screen.getByRole("log")).getAllByRole("button");
    expect(items[0]).toHaveTextContent("Bírságveszély");
    expect(items[1]).toHaveTextContent("Rontja a helyezést");
    expect(items[1]).not.toHaveTextContent("Bírságveszély");
  });

  it("speaks English and German too", async () => {
    await renderWithI18n(<SiteCheckSummary summary={SUMMARY} loading={false} />, "en");
    expect(screen.getByText(/AI assistant/)).toBeInTheDocument();
    expect(screen.getByText("Small job")).toBeInTheDocument();
  });

  it("jumps to the measured item an action refers to, opening its section", async () => {
    const details = document.createElement("details");
    const target = document.createElement("li");
    target.id = siteCheckAnchorId("tech.pageWeight");
    target.scrollIntoView = vi.fn();
    details.appendChild(target);
    document.body.appendChild(details);

    await renderWithI18n(<SiteCheckSummary summary={SUMMARY} loading={false} />);
    fireEvent.click(screen.getByRole("button", { name: /Gyorsítsd az oldalt/ }));

    expect(details.open).toBe(true);
    expect(target.scrollIntoView).toHaveBeenCalled();
    details.remove();
  });
});

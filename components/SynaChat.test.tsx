import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithI18n } from "../test/render";
import { SynaChat } from "./SynaChat";
import { askSyna } from "@/src/services/assistantService";

vi.mock("@/src/services/assistantService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/src/services/assistantService")>()),
  askSyna: vi.fn(),
}));
vi.mock("@/src/analytics", () => ({ trackEvent: vi.fn() }));

const ask = vi.mocked(askSyna);

function typeAndSend(text: string) {
  fireEvent.change(screen.getByLabelText("Kérdés Synának"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Küldés" }));
}

describe("SynaChat", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => ask.mockReset());

  it("greets and offers questions to start with", async () => {
    await renderWithI18n(<SynaChat lang="hu" />);

    expect(screen.getByRole("heading", { name: "Syna" })).toBeInTheDocument();
    expect(screen.getByText(/Syna vagyok, a SynelWeb AI-asszisztense/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mennyibe kerül egy landing oldal?" })
    ).toBeInTheDocument();
  });

  it("asks a suggested question and shows the answer with its next step", async () => {
    ask.mockResolvedValue({
      kind: "reply",
      reply: "150 000 Ft-tól.",
      cta: "quote",
      declined: false,
      brief: "",
    });
    await renderWithI18n(<SynaChat lang="hu" />);

    fireEvent.click(screen.getByRole("button", { name: "Mennyibe kerül egy landing oldal?" }));

    expect(await screen.findByText("150 000 Ft-tól.")).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith(
      [{ role: "user", text: "Mennyibe kerül egy landing oldal?" }],
      "hu"
    );
    const log = screen.getByRole("log");
    expect(within(log).getByText("Mennyibe kerül egy landing oldal?")).toBeInTheDocument();
    expect(within(log).getByRole("link", { name: /Ajánlatkérés/ })).toHaveAttribute(
      "href",
      expect.stringContaining("#ajanlatkeres")
    );
    // Suggestions are only for the start.
    expect(screen.queryByRole("button", { name: "Hogyan zajlik egy projekt?" })).toBeNull();
  });

  it("sends no photo after turning down a question while Andor is off", async () => {
    ask.mockResolvedValue({
      kind: "reply",
      reply: "Ebben nem segíthetek.",
      cta: "none",
      declined: true,
      brief: "",
    });
    await renderWithI18n(<SynaChat lang="hu" />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Ki nyerte a meccset?" } });
    fireEvent.click(screen.getByRole("button", { name: "Küldés" }));
    expect(await screen.findByText("Ebben nem segíthetek.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Andor/ })).toBeNull();
  });

  it("sends Andor's photo after turning down an off-topic question when switched on", async () => {
    vi.stubEnv("VITE_SYNA_ANDOR", "true");
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "Ebben nem segíthetek.",
      cta: "none",
      declined: true,
      brief: "",
    });
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "Négy lépésben.",
      cta: "none",
      declined: false,
      brief: "",
    });
    await renderWithI18n(<SynaChat lang="hu" />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Ki nyerte a meccset?" } });
    fireEvent.click(screen.getByRole("button", { name: "Küldés" }));

    expect(await screen.findByText("Ebben nem segíthetek.")).toBeInTheDocument();
    const photos = screen.getAllByRole("img", { name: /Andor/ });
    expect(photos).toHaveLength(1);
    expect(photos[0]).toHaveAttribute("src", "/syna/andor.webp");
    expect(screen.getByText("Andor, a macskám sem érti a kérdést 🐾")).toBeInTheDocument();

    // An on-topic answer comes without it, and the photo isn't sent to Syna.
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Hogyan zajlik egy projekt?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Küldés" }));
    expect(await screen.findByText("Négy lépésben.")).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /Andor/ })).toHaveLength(1);
    expect(ask).toHaveBeenLastCalledWith(
      [
        { role: "user", text: "Ki nyerte a meccset?" },
        { role: "assistant", text: "Ebben nem segíthetek." },
        { role: "user", text: "Hogyan zajlik egy projekt?" },
      ],
      "hu"
    );
  });

  it("puts the quote card under her latest answer that offers one", async () => {
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "A landing oldal illik hozzád.",
      cta: "quote",
      declined: false,
      brief: "Landing oldal kell a fodrászatomnak.",
    });
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "Webshop is lehet.",
      cta: "quote",
      declined: false,
      brief: "Webshop kell a fodrászatomnak.",
    });
    await renderWithI18n(<SynaChat lang="hu" />);

    typeAndSend("Fodrászatom van, oldal kellene.");
    expect(await screen.findByText("A landing oldal illik hozzád.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Syna összefoglalója/)).toHaveValue(
      "Landing oldal kell a fodrászatomnak."
    );

    typeAndSend("És ha termékeket is árulnék?");
    expect(await screen.findByText("Webshop is lehet.")).toBeInTheDocument();
    const cards = screen.getAllByLabelText(/Syna összefoglalója/);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveValue("Webshop kell a fodrászatomnak.");
    // The brief stays on this side: never sent back to Syna.
    expect(ask.mock.calls[1][0][1]).toEqual({
      role: "assistant",
      text: "A landing oldal illik hozzád.",
    });
  });

  it("sends the whole conversation with the next question", async () => {
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "Szia!",
      cta: "none",
      declined: false,
      brief: "",
    });
    ask.mockResolvedValueOnce({
      kind: "reply",
      reply: "Négy lépésben.",
      cta: "none",
      declined: false,
      brief: "",
    });
    await renderWithI18n(<SynaChat lang="hu" />);

    typeAndSend("Szia");
    await screen.findByText("Szia!");
    typeAndSend("Hogyan dolgozol?");
    await screen.findByText("Négy lépésben.");

    expect(ask).toHaveBeenLastCalledWith(
      [
        { role: "user", text: "Szia" },
        { role: "assistant", text: "Szia!" },
        { role: "user", text: "Hogyan dolgozol?" },
      ],
      "hu"
    );
  });

  it("says so when there is no answer and puts the question back", async () => {
    ask.mockResolvedValue({ kind: "failed" });
    await renderWithI18n(<SynaChat lang="hu" />);

    typeAndSend("Mit csinálsz?");

    expect(await screen.findByText(/Most nem sikerült válaszolnom/)).toBeInTheDocument();
    expect(screen.getByLabelText("Kérdés Synának")).toHaveValue("Mit csinálsz?");
  });

  it("offers a new conversation when it gets too long", async () => {
    ask.mockResolvedValue({
      kind: "reply",
      reply: "Válasz",
      cta: "none",
      declined: false,
      brief: "",
    });
    await renderWithI18n(<SynaChat lang="hu" />);

    for (let question = 1; question <= 6; question += 1) {
      typeAndSend(`Kérdés ${question}`);
      await waitFor(() => expect(screen.getAllByText("Válasz")).toHaveLength(question));
    }

    expect(screen.getByText(/elérte a hosszkorlátot/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Kérdés Synának")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /Új beszélgetés/ })[0]);
    expect(screen.queryByText("Válasz")).toBeNull();
    expect(screen.getByLabelText("Kérdés Synának")).toBeInTheDocument();
  });
});

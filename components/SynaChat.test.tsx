import { beforeEach, describe, expect, it, vi } from "vitest";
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
    ask.mockResolvedValue({ kind: "reply", reply: "150 000 Ft-tól.", cta: "quote" });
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

  it("sends the whole conversation with the next question", async () => {
    ask.mockResolvedValueOnce({ kind: "reply", reply: "Szia!", cta: "none" });
    ask.mockResolvedValueOnce({ kind: "reply", reply: "Négy lépésben.", cta: "none" });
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
    ask.mockResolvedValue({ kind: "reply", reply: "Válasz", cta: "none" });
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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithI18n } from "../test/render";

const { fetchWithTimeout, trackEvent } = vi.hoisted(() => ({
  fetchWithTimeout: vi.fn(),
  trackEvent: vi.fn(),
}));
vi.mock("@/src/fetchWithTimeout", () => ({ fetchWithTimeout }));
vi.mock("@/src/analytics", () => ({ trackEvent }));

import { SynaQuoteCard } from "./SynaQuoteCard";

const BRIEF = "Landing oldal kell a fodrászatomnak, online időpontfoglalással.";

function fillAndSend() {
  fireEvent.change(screen.getByLabelText("Név"), { target: { value: "Teszt Elek" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "teszt@pelda.hu" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Ajánlatkérés küldése" }));
}

describe("SynaQuoteCard", () => {
  beforeEach(() => fetchWithTimeout.mockResolvedValue({ ok: true, status: 201 }));
  afterEach(() => vi.clearAllMocks());

  it("starts with Syna's summary, editable", async () => {
    await renderWithI18n(<SynaQuoteCard brief={BRIEF} lang="hu" />);
    expect(screen.getByLabelText(/Syna összefoglalója/)).toHaveValue(BRIEF);
  });

  it("sends a simple quote request marked as from the chat, straight to the quote API", async () => {
    await renderWithI18n(<SynaQuoteCard brief={BRIEF} lang="hu" />);
    fillAndSend();

    expect(await screen.findByText("Köszönöm, megkaptam az ajánlatkérésed!")).toBeInTheDocument();
    const [url, init] = fetchWithTimeout.mock.calls[0];
    expect(url).toMatch(/\/api\/quote-requests\/$/);
    expect(JSON.parse(init.body)).toEqual({
      mode: "simple",
      service: "unsure",
      serviceName: "Syna chatből",
      name: "Teszt Elek",
      email: "teszt@pelda.hu",
      message: BRIEF,
      consent: true,
      siteLanguage: "hu",
      company: "",
    });
    expect(trackEvent).toHaveBeenCalledWith("quote_form_submit", {
      mode: "syna",
      service: "unsure",
      result: "success",
    });
  });

  it("doesn't send without a name, a valid e-mail and consent", async () => {
    await renderWithI18n(<SynaQuoteCard brief={BRIEF} lang="hu" />);
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "nem-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajánlatkérés küldése" }));

    expect(screen.getByText("Adj meg egy érvényes e-mail-címet.")).toBeInTheDocument();
    expect(
      screen.getByText("A küldéshez fogadd el az adatkezelési tájékoztatót.")
    ).toBeInTheDocument();
    expect(fetchWithTimeout).not.toHaveBeenCalled();
  });

  it("explains a failure and a rate limit, keeping what was typed", async () => {
    fetchWithTimeout.mockResolvedValueOnce({ ok: false, status: 500 });
    await renderWithI18n(<SynaQuoteCard brief={BRIEF} lang="hu" />);
    fillAndSend();
    expect(await screen.findByRole("alert")).toHaveTextContent(/nem sikerült elküldeni/);
    expect(screen.getByLabelText("Név")).toHaveValue("Teszt Elek");

    fetchWithTimeout.mockResolvedValueOnce({ ok: false, status: 429 });
    fireEvent.click(screen.getByRole("button", { name: "Ajánlatkérés küldése" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/túl sok/));
  });
});

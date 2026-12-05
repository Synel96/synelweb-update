import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithI18n } from "../test/render";

const { usePageContext } = vi.hoisted(() => ({ usePageContext: vi.fn() }));
vi.mock("vike-react/usePageContext", () => ({ usePageContext }));
vi.mock("@/src/analytics", () => ({ trackEvent: vi.fn() }));

import { SynaFloating } from "./SynaFloating";

describe("SynaFloating", () => {
  it("opens Syna's chat from the floating button and keeps it when closed", async () => {
    usePageContext.mockReturnValue({ urlPathname: "/hu/szolgaltatasok", lang: "hu" });
    await renderWithI18n(<SynaFloating />);

    fireEvent.click(screen.getByRole("button", { name: "Kérdezd Synát, az AI-asszisztenst" }));

    expect(await screen.findByLabelText("Kérdés Synának")).toBeInTheDocument();
    expect(screen.getByText(/Syna vagyok/)).toBeInTheDocument();

    // The chat's own close button; the panel stays mounted but hidden.
    fireEvent.click(screen.getAllByRole("button", { name: "Chat bezárása" })[0]);
    expect(screen.getByRole("dialog", { hidden: true })).not.toBeVisible();
    expect(
      screen.getByRole("button", { name: "Kérdezd Synát, az AI-asszisztenst" })
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("is not shown on the chatbot page, which has Syna on the page", async () => {
    usePageContext.mockReturnValue({ urlPathname: "/hu/ai-chatbot-fejlesztes", lang: "hu" });
    const { container } = await renderWithI18n(<SynaFloating />);

    expect(container).toBeEmptyDOMElement();
  });
});

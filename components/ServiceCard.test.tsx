import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ServiceCard } from "./ServiceCard";

const shortDescription = "A short description.";
const longDescription = "L".repeat(221);

const baseProps = {
  serviceName: "Landing page",
  description: shortDescription,
  regularPrice: "199 000 Ft",
  discountedPrice: "",
  hasDiscount: false,
  discountLabel: "Sale",
  expandLabel: "Show more",
  collapseLabel: "Show less",
  slug: "landing-page",
  images: [] as string[],
  contactBaseHref: "/en/contact",
  ctaLabel: "Request a quote",
  ctaAriaLabel: "Request a quote for Landing page",
};

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ServiceCard", () => {
  it("shows '- ' lines as a checklist, and the text after it behind More", async () => {
    const description =
      "For small businesses.\n- Up to 5 pages\n- SEO copy included\n\nDetails later.";
    render(<ServiceCard {...baseProps} description={description} />);
    expect(screen.getByText("For small businesses.")).toBeInTheDocument();
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["Up to 5 pages", "SEO copy included"]);
    const more = screen.getByRole("button", { name: "Show more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(more);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(screen.getByText("Details later.")).toBeInTheDocument();
  });

  it("has no More button when a checklist has nothing after it", () => {
    render(<ServiceCard {...baseProps} description={"- One\n- Two"} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("renders the service name, description and regular price", () => {
    render(<ServiceCard {...baseProps} />);
    expect(screen.getByRole("heading", { name: "Landing page" })).toBeInTheDocument();
    expect(screen.getByText(shortDescription)).toBeInTheDocument();
    expect(screen.getByText("199 000 Ft")).toBeInTheDocument();
  });

  it("shows a discount badge and struck-through original price when discounted", () => {
    render(<ServiceCard {...baseProps} hasDiscount discountedPrice="149 000 Ft" />);
    expect(screen.getByText("Sale")).toBeInTheDocument();
    expect(screen.getByText("199 000 Ft")).toBeInTheDocument();
    expect(screen.getByText("149 000 Ft")).toBeInTheDocument();
  });

  it("does not show an expand button for a short description", () => {
    render(<ServiceCard {...baseProps} />);
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("shows an expand/collapse toggle for a long description", async () => {
    render(<ServiceCard {...baseProps} description={longDescription} />);
    const user = userEvent.setup();

    const toggle = screen.getByRole("button", { name: "Show more" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );

    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getByRole("button", { name: "Show more" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("does not render an image carousel when there are no images", () => {
    render(<ServiceCard {...baseProps} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next image" })).not.toBeInTheDocument();
  });

  it("renders images and only shows prev/next controls when there is more than one", () => {
    const { rerender } = render(
      <ServiceCard {...baseProps} images={["https://example.com/a.png"]} />
    );
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Next image" })).not.toBeInTheDocument();

    rerender(
      <ServiceCard
        {...baseProps}
        images={["https://example.com/a.png", "https://example.com/b.png"]}
      />
    );
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Next image" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to image 1" })).toBeInTheDocument();
  });

  it("filters out blank image entries", () => {
    render(<ServiceCard {...baseProps} images={["", "   "]} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("builds the CTA href with the URL-encoded slug appended as a query param", () => {
    render(<ServiceCard {...baseProps} slug="seo & ads" />);
    expect(screen.getByRole("link", { name: baseProps.ctaAriaLabel })).toHaveAttribute(
      "href",
      "/en/contact?service=seo%20%26%20ads#ajanlatkeres"
    );
  });

  it("shows a one-time setup fee and a monthly fee for monthly services", () => {
    render(
      <ServiceCard
        {...baseProps}
        regularPrice="60 000 Ft"
        monthlyPrice="30 000 Ft"
        setupFeeLabel="Egyszeri beállítás"
        monthlyFeeLabel="Havi díj"
        perMonth={(price) => `${price} / hó`}
      />
    );

    expect(screen.getByText("Egyszeri beállítás")).toBeInTheDocument();
    expect(screen.getByText("60 000 Ft")).toBeInTheDocument();
    expect(screen.getByText("Havi díj")).toBeInTheDocument();
    expect(screen.getByText("30 000 Ft / hó")).toBeInTheDocument();
  });

  it("shows a custom monthly fee text when there is no monthly price", () => {
    render(
      <ServiceCard
        {...baseProps}
        regularPrice="35 000 Ft"
        customMonthlyText="Egyedi ár, a kampány méretétől függően"
        setupFeeLabel="Hirdetési fiók beállítása (ha szükséges)"
        monthlyFeeLabel="Havi díj"
      />
    );

    expect(screen.getByText("Hirdetési fiók beállítása (ha szükséges)")).toBeInTheDocument();
    expect(screen.getByText("35 000 Ft")).toBeInTheDocument();
    expect(screen.getByText("Havi díj")).toBeInTheDocument();
    expect(screen.getByText("Egyedi ár, a kampány méretétől függően")).toBeInTheDocument();
  });

  it("shows no fee labels for a one-off service", () => {
    render(<ServiceCard {...baseProps} setupFeeLabel="Egyszeri beállítás" />);

    expect(screen.queryByText("Egyszeri beállítás")).not.toBeInTheDocument();
  });

  it("names the certificates that back the service, linked to their verification page", () => {
    render(
      <ServiceCard
        {...baseProps}
        certifiedLabel="Tanúsítvánnyal igazolva:"
        certifications={[
          { title: "Google Ads Search Certification", url: "https://skillshop.example/1" },
        ]}
      />
    );

    expect(screen.getByText("Tanúsítvánnyal igazolva:")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Google Ads Search Certification" })).toHaveAttribute(
      "href",
      "https://skillshop.example/1"
    );
  });
});

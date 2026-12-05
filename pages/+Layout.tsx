import { useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { Footer } from "../components/Footer";
import { I18nProvider } from "../components/I18nProvider";
import { MobileStickyCta } from "../components/MobileStickyCta";
import { SynaFloating } from "../components/SynaFloating";
import { Navbar } from "../components/Navbar";
import { PageHeroBackground } from "../components/PageHeroBackground";
import { PageLoading } from "../components/PageLoading";
import { PushDrawerBody } from "../components/ui/push-drawer";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";

// Shared across the app lifetime so both effects below wait on the same
// one-time setup instead of racing each other (dynamic import() of the same
// module is deduped, so calling it again here is cheap).
let contentRevealReadyPromise: Promise<void> | null = null;

function ensureContentRevealReady(): Promise<void> {
  if (!contentRevealReadyPromise) {
    // Defer non-critical animation CSS so it doesn't block first paint,
    // then flip the body classes once styles are available.
    contentRevealReadyPromise = import("./Layout.noncritical.css").then(
      () =>
        new Promise<void>((resolve) => {
          document.body.classList.add("content-animate");
          document.body.classList.remove("content-ready");

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              document.body.classList.add("content-ready");
              resolve();
            });
          });
        })
    );
  }

  return contentRevealReadyPromise;
}

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const pageContext = usePageContext() as {
    urlPathname?: string;
    config?: { heroBackground?: boolean };
  };
  const [menuOpen, setMenuOpen] = useState(false);

  // Client-side navigation (e.g. the drawer's language switcher) doesn't
  // remount the layout, so make sure the page never stays pushed aside.
  useEffect(() => {
    setMenuOpen(false);
  }, [pageContext.urlPathname]);

  useEffect(() => {
    void ensureContentRevealReady();
  }, []);

  // Card spotlight: one delegated listener feeds the pointer position over a
  // .fancy-card / .bento-card into --fc-x / --fc-y (see Layout.css). Mouse and
  // pen only, at most once per frame.
  useEffect(() => {
    let frame = 0;
    let pending: { card: HTMLElement; x: number; y: number } | null = null;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>(".fancy-card, .bento-card");
      if (!card) return;
      pending = { card, x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!pending) return;
        const rect = pending.card.getBoundingClientRect();
        pending.card.style.setProperty("--fc-x", `${pending.x - rect.left}px`);
        pending.card.style.setProperty("--fc-y", `${pending.y - rect.top}px`);
        pending = null;
      });
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Reveal [data-reveal] sections as they scroll into view rather than all
  // at once on page load, so content below the fold still animates in.
  // Re-runs on client-side navigation since Layout itself doesn't remount.
  // Waits for ensureContentRevealReady() so elements already hidden by CSS
  // when they're marked revealed — otherwise the animation's "both" fill
  // mode can snap already-visible content back to hidden for an instant.
  useEffect(() => {
    let cancelled = false;
    let observer: IntersectionObserver | null = null;

    void ensureContentRevealReady().then(() => {
      if (cancelled) return;

      const elements = Array.from(
        document.querySelectorAll<HTMLElement>("#page-content [data-reveal]")
      );
      if (elements.length === 0) return;

      if (typeof IntersectionObserver === "undefined") {
        elements.forEach((element) => element.classList.add("is-revealed"));
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add("is-revealed");
            observer?.unobserve(entry.target);
          }
        },
        // threshold is a ratio of the *target's own* area, so a section taller
        // than the viewport (e.g. several stacked cards on mobile) can never
        // reach a double-digit percentage on screen at once - it would stay
        // at opacity:0 forever. 0 fires as soon as any pixel crosses into the
        // rootMargin-trimmed viewport, which still delays the reveal until
        // the section is actually approaching view.
        { threshold: 0, rootMargin: "0px 0px -10% 0px" }
      );

      elements.forEach((element) => observer?.observe(element));
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [pageContext.urlPathname]);

  return (
    <div className="notranslate flex min-h-screen flex-col" translate="no">
      <a href="#page-content" className="skip-link">
        {t("a11y.skipToContent")}
      </a>
      <PageLoading />
      {/* Kept outside <PushDrawerBody>: its transform while the drawer is
          open would turn `position: fixed` into "fixed to the wrapper", so
          the background would stretch over the whole page and scroll. */}
      {pageContext.config?.heroBackground ? <PageHeroBackground /> : null}
      <Navbar menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} />
      <PushDrawerBody open={menuOpen} className="flex flex-1 flex-col">
        <main id="page-content" className="flex-1">
          {children}
        </main>
        <Footer />
      </PushDrawerBody>
      <MobileStickyCta />
      <SynaFloating />
      <Analytics />
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <LayoutInner>{children}</LayoutInner>
    </I18nProvider>
  );
}

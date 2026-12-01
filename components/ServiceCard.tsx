import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheckIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { Button } from "@/components/ui/button";
import { useSnapCarousel } from "@/src/hooks/use-snap-carousel";
import { prefersReducedMotion } from "@/src/prefersReducedMotion";
import { QUOTE_FORM_ANCHOR } from "@/src/quoteForm";
import { trackEvent } from "@/src/analytics";
import { parseServiceDescription } from "@/src/serviceDescription";

type ServiceCardProps = {
  serviceName: string;
  description: string;
  regularPrice: string;
  discountedPrice: string;
  hasDiscount: boolean;
  discountLabel: string;
  // With a monthly fee, the regular/discounted price is the one-time setup fee.
  monthlyPrice?: string;
  // Shown in place of a monthly price when the fee is quoted individually.
  customMonthlyText?: string;
  setupFeeLabel?: string;
  monthlyFeeLabel?: string;
  perMonth?: (price: string) => string;
  // Certificates that back this service (e.g. Google Ads for ad management).
  certifications?: Array<{ title: string; url: string }>;
  certifiedLabel?: string;
  expandLabel: string;
  collapseLabel: string;
  slug: string;
  images: string[];
  contactBaseHref: string;
  ctaLabel: string;
  ctaAriaLabel: string;
};

export function ServiceCard({
  serviceName,
  description,
  regularPrice,
  discountedPrice,
  hasDiscount,
  discountLabel,
  monthlyPrice = "",
  customMonthlyText = "",
  setupFeeLabel = "",
  monthlyFeeLabel = "",
  perMonth = (price) => price,
  certifications = [],
  certifiedLabel = "",
  expandLabel,
  collapseLabel,
  slug,
  images,
  contactBaseHref,
  ctaLabel,
  ctaAriaLabel,
}: ServiceCardProps) {
  const hasMonthly = Boolean(monthlyPrice || customMonthlyText);
  const COLLAPSED_DESCRIPTION_HEIGHT = 112;
  const EXPAND_SCROLL_OFFSET = 96;
  const slides = useMemo(() => images.filter((image) => image.trim().length > 0), [images]);
  const { scrollRef, activeIndex, scrollToIndex, prev, next, handleScroll } = useSnapCarousel(
    slides.length
  );
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  // "- " lines in the description become a checklist; the text after the
  // list (if any) is what the "More" button shows.
  const parsed = useMemo(() => parseServiceDescription(description), [description]);
  const hasList = parsed.bullets.length > 0;
  const collapsibleText = hasList ? parsed.details : parsed.intro;
  const hasLongDescription = hasList ? collapsibleText.length > 0 : collapsibleText.length > 220;
  const collapsedHeight = hasList ? 0 : COLLAPSED_DESCRIPTION_HEIGHT;
  const articleRef = useRef<HTMLElement | null>(null);
  const descriptionRef = useRef<HTMLParagraphElement | null>(null);
  const [expandedHeight, setExpandedHeight] = useState(0);

  useEffect(() => {
    const element = descriptionRef.current;
    if (!element) return;
    setExpandedHeight(element.scrollHeight);
  }, [collapsibleText]);

  useEffect(() => {
    if (!isDescriptionExpanded) return;

    const articleElement = articleRef.current;
    if (!articleElement) return;

    const scrollIntoComfortView = () => {
      const rect = articleElement.getBoundingClientRect();
      const targetTop = window.scrollY + rect.top - EXPAND_SCROLL_OFFSET;
      const currentTop = window.scrollY;

      if (Math.abs(targetTop - currentTop) < 12) return;

      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    };

    const frameId = window.requestAnimationFrame(() => {
      window.setTimeout(scrollIntoComfortView, 140);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isDescriptionExpanded, expandedHeight]);

  const quoteHref = `${contactBaseHref}?service=${encodeURIComponent(slug)}#${QUOTE_FORM_ANCHOR}`;

  return (
    <article
      ref={articleRef}
      className="fancy-card flex flex-col self-start rounded-3xl p-6 sm:p-8"
    >
      <h3 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
        {serviceName}
      </h3>
      <span className="fancy-title-bar" aria-hidden="true" />

      <div className="mt-4">
        {hasList ? (
          <>
            {parsed.intro ? (
              <p className="text-sm leading-7 whitespace-pre-line text-white/80 sm:text-base">
                {parsed.intro}
              </p>
            ) : null}
            <ul className={`${parsed.intro ? "mt-3" : ""} space-y-2`}>
              {parsed.bullets.map((bullet, index) => (
                <li
                  key={`${index}-${bullet}`}
                  className="flex items-start gap-2.5 text-sm leading-6 text-white/85 sm:text-base"
                >
                  <CheckIcon className="mt-1 size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {collapsibleText ? (
          <div
            className={`overflow-hidden transition-[max-height] duration-400 ease-in-out ${
              hasList && isDescriptionExpanded ? "mt-3" : ""
            }`}
            style={{
              maxHeight: hasLongDescription
                ? `${isDescriptionExpanded ? expandedHeight : collapsedHeight}px`
                : undefined,
            }}
            aria-hidden={hasList && !isDescriptionExpanded ? true : undefined}
          >
            <p
              ref={descriptionRef}
              className="text-sm leading-7 whitespace-pre-line text-white/80 sm:text-base"
            >
              {collapsibleText}
            </p>
          </div>
        ) : null}

        {hasLongDescription ? (
          <button
            type="button"
            className="mt-3 inline-flex items-center text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-opacity hover:opacity-80"
            onClick={() => setIsDescriptionExpanded((current) => !current)}
            aria-expanded={isDescriptionExpanded}
          >
            {isDescriptionExpanded ? collapseLabel : expandLabel}
          </button>
        ) : null}
      </div>

      {hasMonthly ? (
        <p className="mt-4 text-[0.68rem] font-semibold tracking-[0.16em] text-white/55 uppercase">
          {setupFeeLabel}
        </p>
      ) : null}
      <div className={`${hasMonthly ? "mt-1.5" : "mt-4"} flex flex-wrap items-center gap-3`}>
        {hasDiscount ? (
          <>
            <span className="inline-flex items-center rounded-full border border-transparent bg-[linear-gradient(120deg,var(--color-secondary-warm),var(--color-secondary-hot)_62%,var(--color-secondary-warm))] px-3 py-1 text-[0.68rem] font-bold tracking-[0.18em] text-[#1a0a06] uppercase">
              {discountLabel}
            </span>
            <p className="text-sm font-semibold tracking-[0.08em] text-white/50 uppercase line-through decoration-white/45">
              {regularPrice}
            </p>
            <p className="text-lg font-extrabold tracking-[0.08em] text-emerald-300 uppercase sm:text-xl">
              {discountedPrice}
            </p>
          </>
        ) : (
          <p className="text-sm font-semibold tracking-[0.08em] text-emerald-400 uppercase">
            {regularPrice}
          </p>
        )}
      </div>

      {hasMonthly ? (
        <div className="mt-3">
          <p className="text-[0.68rem] font-semibold tracking-[0.16em] text-white/55 uppercase">
            {monthlyFeeLabel}
          </p>
          {monthlyPrice ? (
            <p className="mt-1.5 text-lg font-extrabold tracking-[0.06em] text-emerald-300 sm:text-xl">
              {perMonth(monthlyPrice)}
            </p>
          ) : (
            <p className="mt-1.5 text-base font-semibold text-emerald-300 sm:text-lg">
              {customMonthlyText}
            </p>
          )}
        </div>
      ) : null}

      {certifications.length > 0 ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/70">
          <BadgeCheckIcon className="size-4 shrink-0 text-emerald-300" aria-hidden="true" />
          <span>{certifiedLabel}</span>
          {certifications.map((cert, index) => (
            <span key={cert.url || cert.title}>
              {cert.url ? (
                <a
                  href={cert.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-emerald-300 underline decoration-emerald-300/40 underline-offset-4 transition-colors hover:text-emerald-200"
                >
                  {cert.title}
                </a>
              ) : (
                <span className="font-semibold text-emerald-300">{cert.title}</span>
              )}
              {index < certifications.length - 1 ? "," : ""}
            </span>
          ))}
        </p>
      ) : null}

      {slides.length > 0 ? (
        <div className="mt-6 space-y-3">
          <div className="fancy-media relative overflow-hidden rounded-2xl">
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="no-scrollbar flex touch-pan-y snap-x snap-mandatory overflow-x-auto scroll-smooth lg:touch-auto"
            >
              {slides.map((src, index) => (
                <div key={`${src}-${index}`} className="w-full shrink-0 snap-center">
                  <img
                    src={src}
                    alt={`${serviceName} image ${index + 1}`}
                    className="aspect-[16/10] w-full object-cover"
                    loading={index === 0 ? "eager" : "lazy"}
                    decoding="async"
                    crossOrigin="anonymous"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ))}
            </div>
          </div>

          {slides.length > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={prev}
                className="fancy-arrow rounded-full text-white hover:bg-black/40"
                aria-label="Previous image"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>

              <div className="flex items-center gap-1.5">
                {slides.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`h-1.5 rounded-full transition-all ${
                      index === activeIndex
                        ? "w-5 bg-(--accent)"
                        : "w-2 bg-white/30 hover:bg-white/55"
                    }`}
                    onClick={() => scrollToIndex(index)}
                    aria-label={`Go to image ${index + 1}`}
                  />
                ))}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={next}
                className="fancy-arrow rounded-full text-white hover:bg-black/40"
                aria-label="Next image"
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto pt-6">
        <ConversionCtaButton
          href={quoteHref}
          ariaLabel={ctaAriaLabel}
          onClick={() => trackEvent("quote_cta_click", { location: "service_card", service: slug })}
          className="h-auto min-h-12 w-full max-w-full px-5 py-3 text-center leading-tight whitespace-normal"
        >
          {ctaLabel}
        </ConversionCtaButton>
      </div>
    </article>
  );
}

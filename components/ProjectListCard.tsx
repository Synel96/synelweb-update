import { ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import { TechnologyLogo, type TechnologyLogoName } from "@/components/TechnologyLogo";
import { scoreTone } from "@/components/LighthouseScoreRing";
import {
  cloudinarySizedImageUrl,
  isCloudinaryImageUrl,
  withCloudinaryAutoParams,
} from "@/src/cloudinary";

type ProjectListCardProps = {
  name: string;
  headingLevel?: "h2" | "h3";
  image: string;
  prioritizeImage?: boolean;
  excerpt: string;
  stack: Array<{ name: string; logo: TechnologyLogoName }>;
  // Average of the Lighthouse scores, or null when there are none.
  averageScore: number | null;
  averageScoreLabel: string;
  detailHref: string;
  detailLabel: string;
  detailAriaLabel: string;
  liveHref: string;
  liveLabel: string;
  ownProjectLabel?: string;
  onDetailClick?: () => void;
  onLiveClick?: () => void;
};

const SCORE_BADGE = {
  good: "border-emerald-300/40 bg-emerald-400/15 text-emerald-200",
  average: "border-amber-300/40 bg-amber-400/15 text-amber-200",
  poor: "border-rose-300/40 bg-rose-400/15 text-rose-200",
} as const;

function imageSources(image: string) {
  const normalized = withCloudinaryAutoParams(image);
  if (!isCloudinaryImageUrl(normalized)) return { src: normalized };
  return {
    src: cloudinarySizedImageUrl(normalized, 768),
    srcSet: [480, 768, 1024]
      .map((width) => `${cloudinarySizedImageUrl(normalized, width)} ${width}w`)
      .join(", "),
    sizes: "(max-width: 768px) 92vw, (max-width: 1280px) 46vw, 560px",
  };
}

// One project in the projects list: a picture, a short teaser, the stack and
// two ways on: the live site, or the project's own page with everything.
export function ProjectListCard({
  name,
  headingLevel = "h2",
  image,
  prioritizeImage = false,
  excerpt,
  stack,
  averageScore,
  averageScoreLabel,
  detailHref,
  detailLabel,
  detailAriaLabel,
  liveHref,
  liveLabel,
  ownProjectLabel,
  onDetailClick,
  onLiveClick,
}: ProjectListCardProps) {
  const HeadingTag = headingLevel;
  const sources = image ? imageSources(image) : null;

  return (
    <article className="fancy-card fancy-card-lift group flex h-full flex-col overflow-hidden rounded-[1.7rem]">
      <a
        href={detailHref}
        onClick={onDetailClick}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-[16/10] overflow-hidden bg-black/30"
      >
        {sources ? (
          <img
            {...sources}
            alt=""
            width={768}
            height={480}
            loading={prioritizeImage ? "eager" : "lazy"}
            fetchPriority={prioritizeImage ? "high" : undefined}
            className="size-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
          />
        ) : null}
        {averageScore !== null ? (
          <span
            className={`absolute top-3 right-3 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur ${SCORE_BADGE[scoreTone(averageScore)]}`}
          >
            {averageScoreLabel}: {averageScore}
          </span>
        ) : null}
      </a>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {ownProjectLabel ? (
          <span className="mb-2 inline-flex w-fit items-center rounded-full border border-(--accent)/40 bg-(--accent)/12 px-2.5 py-0.5 text-[0.68rem] font-semibold tracking-[0.1em] text-(--accent) uppercase">
            {ownProjectLabel}
          </span>
        ) : null}
        <HeadingTag className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
          <a href={detailHref} onClick={onDetailClick} className="hover:text-(--accent)">
            {name}
          </a>
        </HeadingTag>
        <span className="fancy-title-bar" aria-hidden="true" />

        <p className="mt-4 text-sm leading-7 text-white/78">{excerpt}</p>

        {stack.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {stack.map((item) => (
              <li
                key={item.name}
                className="fancy-chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"
              >
                <TechnologyLogo name={item.logo} className="size-3.5" />
                <span className="text-[0.7rem] font-medium text-white/85">{item.name}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-3 pt-6">
          <a
            href={detailHref}
            onClick={onDetailClick}
            aria-label={detailAriaLabel}
            className="fancy-action inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold tracking-[0.08em] text-white uppercase"
          >
            <span>{detailLabel}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </a>
          {liveHref ? (
            <a
              href={liveHref}
              target="_blank"
              rel="noreferrer"
              onClick={onLiveClick}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold tracking-[0.08em] text-white/85 uppercase transition-colors hover:border-(--accent)/60 hover:text-white"
            >
              <span>{liveLabel}</span>
              <ExternalLinkIcon className="size-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

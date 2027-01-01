import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownComponents } from "@/components/markdownComponents";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { ArrowLeftIcon, ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import { ConversionCtaButton } from "@/components/ConversionCtaButton";
import { LighthouseScoreRing } from "@/components/LighthouseScoreRing";
import { ProjectPreviewCarousel } from "@/components/ProjectPreviewCarousel";
import { TechnologyLogo } from "@/components/TechnologyLogo";
import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { quoteFormHref } from "@/src/quoteForm";
import { trackEvent } from "@/src/analytics";
import { knownStack, toParagraphs } from "@/src/projectDisplay";
import type { Project } from "@/src/services/projectServices";

type ProjectLink = Pick<Project, "slug" | "name">;

type Data = {
  project: Project | null;
  previousProject: ProjectLink | null;
  nextProject: ProjectLink | null;
  fetchError: boolean;
  notFound: boolean;
};

const EYEBROW = "text-[0.68rem] font-semibold tracking-[0.16em] text-(--accent) uppercase";

export default function Page() {
  const { t } = useTranslation();
  const pageContext = usePageContext() as { data?: Data; lang?: SupportedLang };
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const data = pageContext.data;
  const project = data?.project ?? null;
  const listHref = localizePath("/projects", lang);

  const scoreLabels: Record<string, string> = useMemo(
    () => ({
      performance: t("homeFlow.projects.scoreLabels.performance"),
      accessibility: t("homeFlow.projects.scoreLabels.accessibility"),
      bestPractices: t("homeFlow.projects.scoreLabels.bestPractices"),
      seo: t("homeFlow.projects.scoreLabels.seo"),
    }),
    [t]
  );

  const backLink = (
    <a
      href={listHref}
      className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-opacity hover:opacity-80"
    >
      <ArrowLeftIcon className="size-4" aria-hidden="true" />
      {t("projectsPage.detail.back")}
    </a>
  );

  if (!project) {
    return (
      <section className="mx-auto w-full max-w-3xl px-6 pt-36 pb-20 text-center sm:pt-40">
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/3 p-8">
          <p className="text-base text-white/86">
            {data?.notFound ? t("projectsPage.detail.notFound") : t("projectsPage.fetchError")}
          </p>
        </div>
        <div className="mt-8">{backLink}</div>
      </section>
    );
  }

  const stack = knownStack(project.stack);
  const paragraphs = toParagraphs(project.description);
  const scoreGroups = [
    {
      key: "mobile",
      label: t("homeFlow.projects.scoreGroups.mobile"),
      scores: project.mobileScores,
    },
    {
      key: "desktop",
      label: t("homeFlow.projects.scoreGroups.desktop"),
      scores: project.desktopScores,
    },
  ].filter((group) => group.scores.length > 0);

  return (
    <article className="mx-auto w-full max-w-6xl px-6 pt-32 pb-16 sm:pt-36 sm:pb-20">
      <div className="mb-8">{backLink}</div>

      <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className={EYEBROW}>{t("projectsPage.detail.eyebrow")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
              {project.name}
            </h1>
            {project.isOwnProject ? (
              <span className="inline-flex items-center rounded-full border border-(--accent)/40 bg-(--accent)/12 px-2.5 py-0.5 text-[0.68rem] font-semibold tracking-[0.1em] text-(--accent) uppercase">
                {t("projectsPage.ownProject")}
              </span>
            ) : null}
          </div>
          <span className="fancy-title-bar" aria-hidden="true" />
        </div>
        {project.liveUrl ? (
          <a
            href={project.liveUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() =>
              trackEvent("project_click", {
                project: project.slug,
                target: "live",
                location: "project_detail",
              })
            }
            className="fancy-action inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold tracking-[0.08em] text-white uppercase"
          >
            <span>{t("homeFlow.projects.liveCta")}</span>
            <ExternalLinkIcon className="size-4" aria-hidden="true" />
          </a>
        ) : null}
      </header>

      <div className="fancy-card rounded-[1.7rem] p-3 sm:p-4">
        <ProjectPreviewCarousel
          previewImage={project.previewImage}
          otherImages={project.otherImages}
          title={project.name}
          prioritize
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            {t("projectsPage.detail.aboutTitle")}
          </h2>
          {project.details ? (
            <div className="-mt-2">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {project.details}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="mt-4 space-y-4 text-base leading-8 text-white/80">
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          {stack.length > 0 ? (
            <section className="fancy-panel rounded-2xl p-5">
              <h2 className={EYEBROW}>{t("homeFlow.projects.stackLabel")}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {stack.map((item) => (
                  <li
                    key={item.name}
                    className="fancy-chip inline-flex items-center gap-2 rounded-full px-3 py-1.5"
                  >
                    <TechnologyLogo name={item.logo} className="size-4" />
                    <span className="text-xs font-medium text-white/88">{item.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {scoreGroups.length > 0 ? (
            <section className="fancy-panel rounded-2xl p-5">
              <h2 className={EYEBROW}>{t("homeFlow.projects.lighthouseTitle")}</h2>
              <p className="mt-1 text-xs text-white/60">{t("projectsPage.detail.scoresNote")}</p>
              <div className="mt-4 space-y-5">
                {scoreGroups.map((group) => (
                  <div key={group.key}>
                    <p className="text-[0.68rem] font-semibold tracking-[0.14em] text-white/65 uppercase">
                      {group.label}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                      {group.scores.map((item) => (
                        <LighthouseScoreRing
                          key={`${group.key}-${item.label}`}
                          label={scoreLabels[item.label] ?? item.label}
                          score={item.value}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      {data?.previousProject || data?.nextProject ? (
        <nav
          aria-label={t("projectsPage.detail.back")}
          className="mt-12 grid gap-4 border-t border-white/10 pt-8 sm:grid-cols-2"
        >
          {data.previousProject ? (
            <a
              href={localizePath(`/projects/${data.previousProject.slug}`, lang)}
              className="fancy-panel group rounded-2xl p-4 transition-colors hover:border-(--accent)/50"
            >
              <span className="flex items-center gap-2 text-xs text-white/60">
                <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
                {t("projectsPage.detail.previous")}
              </span>
              <span className="mt-1 block font-semibold text-white group-hover:text-(--accent)">
                {data.previousProject.name}
              </span>
            </a>
          ) : (
            <span className="hidden sm:block" />
          )}
          {data.nextProject ? (
            <a
              href={localizePath(`/projects/${data.nextProject.slug}`, lang)}
              className="fancy-panel group rounded-2xl p-4 text-right transition-colors hover:border-(--accent)/50"
            >
              <span className="flex items-center justify-end gap-2 text-xs text-white/60">
                {t("projectsPage.detail.next")}
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="mt-1 block font-semibold text-white group-hover:text-(--accent)">
                {data.nextProject.name}
              </span>
            </a>
          ) : null}
        </nav>
      ) : null}

      <div className="fancy-card mx-auto mt-16 max-w-2xl rounded-3xl p-8 text-center sm:p-10">
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {t("projectsPage.cta.title")}
        </h2>
        <p className="mt-3 text-base leading-7 text-white/78">{t("projectsPage.cta.text")}</p>
        <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <ConversionCtaButton
            href={quoteFormHref(lang)}
            onClick={() => trackEvent("quote_cta_click", { location: "project_detail" })}
            ariaLabel={t("projectsPage.cta.contactAriaLabel")}
          >
            {t("projectsPage.cta.contactLabel")}
          </ConversionCtaButton>
          <a
            href={listHref}
            className="text-sm font-semibold tracking-[0.08em] text-(--accent) uppercase transition-colors hover:text-(--primary)"
          >
            {t("projectsPage.detail.back")} →
          </a>
        </div>
      </div>
    </article>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import BlogPostsDisplay from "@/components/BlogPostsDisplay";
import BlogPostsDisplaySkeleton from "@/components/BlogPostsDisplaySkeleton";
import BlogPostsPagination from "@/components/BlogPostsPagination";
import BlogPostsPaginationSkeleton from "@/components/BlogPostsPaginationSkeleton";
import { resolveCurrentLang } from "@/src/localizedRoutes";
import { getBlogPosts, type BlogPost } from "@/src/services/blogPostsService";
import type { AppLang } from "@/src/services/serviceCardsService";

type Data = {
  posts: BlogPost[];
  fetchError: boolean;
};

const POSTS_PER_PAGE = 6;
type CategoryFilter = "all" | "professional" | "casual" | "dirtyFinancials";
type SortOrder = "newest" | "oldest";

function normalizeCategory(category: string): Exclude<CategoryFilter, "all"> {
  const normalized = category.trim().toLowerCase();
  if (normalized === "casual") return "casual";
  if (normalized === "dirty-financials") return "dirtyFinancials";
  return "professional";
}

function parseCreatedAt(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getBlogPageFallbacks(lang: "en" | "hu" | "de") {
  if (lang === "de") {
    return {
      label: "Blog",
      title: "Fachartikel, praktische Notizen und strategische Web-Beiträge.",
      intro:
        "Hier findest du Fachbeiträge, Umsetzungsnotizen und praktische Beobachtungen aus realen Webprojekten.",
      languageNotice: "Beiträge ohne deutsche Übersetzung werden auf Ungarisch angezeigt.",
      fetchError:
        "Die Blogbeiträge konnten gerade nicht geladen werden. Bitte versuche es später erneut.",
      emptyState: "Derzeit sind keine Blogbeiträge verfügbar.",
    };
  }

  if (lang === "en") {
    return {
      label: "Blog",
      title: "Insights, practical notes, and web strategy articles.",
      intro:
        "Here you can find professional articles, implementation notes, and practical observations from real web projects.",
      languageNotice: "Posts without an English translation are shown in Hungarian.",
      fetchError: "Blog posts could not be loaded right now. Please try again later.",
      emptyState: "No blog posts are available right now.",
    };
  }

  return {
    label: "Blog",
    title: "Szakmai cikkek, gyakorlati jegyzetek és webes stratégiai írások.",
    intro:
      "Itt találod a szakmai bejegyzéseimet, megvalósítási tapasztalataimat és a valós webes projektekből származó gyakorlati megfigyeléseket.",
    languageNotice: "A lefordítatlan bejegyzések magyarul jelennek meg.",
    fetchError: "A blogbejegyzések most nem tölthetők be. Kérlek, próbáld meg később.",
    emptyState: "Jelenleg nincs elérhető blogbejegyzés.",
  };
}

function translateWithFallback(
  t: (key: string, options?: { defaultValue?: string }) => string,
  key: string,
  fallback: string
) {
  const value = t(key, { defaultValue: fallback });
  return value === key ? fallback : value;
}

function toAppLang(language: string): AppLang {
  const normalized = language.toLowerCase();
  if (normalized.startsWith("hu")) return "hu";
  if (normalized.startsWith("de")) return "de";
  return "en";
}

export default function Page() {
  const { i18n } = useTranslation("common");
  const pageContext = usePageContext() as { data?: Data; lang?: "en" | "hu" | "de" };
  const initialPosts = pageContext.data?.posts ?? [];
  const initialFetchError = pageContext.data?.fetchError ?? true;

  const [posts, setPosts] = useState<BlogPost[]>(initialPosts);
  const [fetchError, setFetchError] = useState(initialFetchError);
  const [isLoading, setIsLoading] = useState(initialPosts.length === 0 && !initialFetchError);
  const routeLang = resolveCurrentLang(pageContext.lang);
  const fallbacks = getBlogPageFallbacks(routeLang);
  const t = i18n.getFixedT(routeLang, "common");
  const locale = routeLang;
  const isHungarianLocale = routeLang === "hu";
  const [currentPage, setCurrentPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  const blogLabel = translateWithFallback(t, "blogPage.label", fallbacks.label);
  const blogTitle = translateWithFallback(t, "blogPage.title", fallbacks.title);
  const blogIntro = translateWithFallback(t, "blogPage.intro", fallbacks.intro);
  const languageNotice = translateWithFallback(
    t,
    "blogPage.languageNotice",
    fallbacks.languageNotice
  );
  const fetchErrorLabel = translateWithFallback(t, "blogPage.fetchError", fallbacks.fetchError);
  const emptyStateLabel = translateWithFallback(t, "blogPage.emptyState", fallbacks.emptyState);
  const controlsCategoryLabel = translateWithFallback(t, "blogPage.controls.category", "Kategória");
  const controlsSortLabel = translateWithFallback(t, "blogPage.controls.sort", "Rendezés");
  const controlsAllCategoriesLabel = translateWithFallback(
    t,
    "blogPage.controls.allCategories",
    "Minden kategória"
  );
  const controlsProfessionalLabel = translateWithFallback(
    t,
    "blogPage.categories.professional",
    "Szakmai"
  );
  const controlsCasualLabel = translateWithFallback(t, "blogPage.categories.casual", "Hétköznapi");
  const controlsDirtyFinancialsLabel = translateWithFallback(
    t,
    "blogPage.categories.dirtyFinancials",
    "Piszkos anyagiak"
  );
  const controlsNewestLabel = translateWithFallback(t, "blogPage.controls.newest", "Legújabb elöl");
  const controlsOldestLabel = translateWithFallback(
    t,
    "blogPage.controls.oldest",
    "Legrégebbi elöl"
  );
  const categoryOptions: { value: CategoryFilter; label: string }[] = [
    { value: "all", label: controlsAllCategoriesLabel },
    { value: "professional", label: controlsProfessionalLabel },
    { value: "casual", label: controlsCasualLabel },
    { value: "dirtyFinancials", label: controlsDirtyFinancialsLabel },
  ];
  const filteredEmptyStateLabel = translateWithFallback(
    t,
    "blogPage.filteredEmptyState",
    "Nincs találat a kiválasztott szűrésre."
  );

  useEffect(() => {
    setPosts(initialPosts);
    setFetchError(initialFetchError);
    setIsLoading(initialPosts.length === 0 && !initialFetchError);
  }, [initialPosts, initialFetchError]);

  const postsRef = useRef(posts);
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  useEffect(() => {
    let isMounted = true;

    async function refreshPosts() {
      const lang = toAppLang(routeLang);

      try {
        const latestPosts = await getBlogPosts(lang);
        if (!isMounted) return;

        setPosts(latestPosts);
        setFetchError(false);
      } catch {
        if (!isMounted) return;
        // Keep showing the already-loaded (e.g. prerendered) posts instead
        // of blanking the page; only surface the error when there's
        // nothing to fall back to.
        if (postsRef.current.length === 0) {
          setFetchError(true);
        }
      } finally {
        if (!isMounted) return;
        setIsLoading(false);
      }
    }

    refreshPosts();

    return () => {
      isMounted = false;
    };
  }, [routeLang]);

  useEffect(() => {
    setCurrentPage(1);
  }, [posts, categoryFilter, sortOrder]);

  const visiblePosts = useMemo(() => {
    const filtered =
      categoryFilter === "all"
        ? posts
        : posts.filter((post) => normalizeCategory(post.category) === categoryFilter);

    return [...filtered].sort((a, b) => {
      const aDate = parseCreatedAt(a.createdAt);
      const bDate = parseCreatedAt(b.createdAt);
      return sortOrder === "newest" ? bDate - aDate : aDate - bDate;
    });
  }, [posts, categoryFilter, sortOrder]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(visiblePosts.length / POSTS_PER_PAGE));
  }, [visiblePosts.length]);

  const paginatedPosts = useMemo(() => {
    const page = Math.min(Math.max(1, currentPage), totalPages);
    const startIndex = (page - 1) * POSTS_PER_PAGE;
    return visiblePosts.slice(startIndex, startIndex + POSTS_PER_PAGE);
  }, [visiblePosts, currentPage, totalPages]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    setCurrentPage(page);
  };

  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-4 pt-32 pb-16 sm:px-6 sm:pt-40 sm:pb-20">
        <header className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
          <hgroup>
            <h1 className="text-xs font-semibold tracking-[0.18em] text-(--accent) uppercase">
              {t("pageH1.blog")}
            </h1>
            <p className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {blogTitle}
            </p>
          </hgroup>
          <p className="mt-4 text-base leading-7 text-white/80 sm:text-left sm:text-lg sm:leading-8">
            {blogIntro}
          </p>
        </header>

        {posts.some((post) => post.language !== routeLang) ? (
          <div
            className="mb-8 rounded-2xl border border-amber-300/40 bg-amber-500/10 px-5 py-4"
            role="status"
          >
            <p className="text-sm leading-7 font-medium text-amber-100 sm:text-base">
              {languageNotice}
            </p>
          </div>
        ) : null}

        {!isLoading && !fetchError && posts.length > 0 ? (
          <>
            <div className="mb-6 flex flex-col gap-3 sm:hidden" data-reveal>
              <div
                role="group"
                aria-label={controlsCategoryLabel}
                className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4"
              >
                {categoryOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={categoryFilter === option.value}
                    onClick={() => setCategoryFilter(option.value)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      categoryFilter === option.value
                        ? "border-(--accent) bg-(--accent) text-white"
                        : "border-white/15 bg-white/5 text-white/78"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 self-end text-sm text-white/62">
                <span>{controlsSortLabel}:</span>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                  className="h-9 cursor-pointer rounded-full border border-white/15 bg-[#0d1324] px-3 text-sm font-semibold text-white/90 outline-none focus:border-(--accent)"
                >
                  <option value="newest">{controlsNewestLabel}</option>
                  <option value="oldest">{controlsOldestLabel}</option>
                </select>
              </label>
            </div>
            <div className="fancy-card mb-8 hidden rounded-3xl p-5 sm:block sm:p-6" data-reveal>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm font-semibold text-white/85">
                  <span className="text-xs tracking-[0.08em] text-white/62 uppercase">
                    {controlsCategoryLabel}
                  </span>
                  <select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value as CategoryFilter)}
                    className="h-12 cursor-pointer rounded-2xl border border-white/16 bg-[linear-gradient(165deg,rgba(22,32,58,0.96),rgba(13,19,36,0.98))] px-4 pr-11 text-[0.95rem] text-white/92 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition duration-200 outline-none hover:border-white/30 focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(88,177,255,0.22)]"
                  >
                    <option value="all">{controlsAllCategoriesLabel}</option>
                    <option value="professional">{controlsProfessionalLabel}</option>
                    <option value="casual">{controlsCasualLabel}</option>
                    <option value="dirtyFinancials">{controlsDirtyFinancialsLabel}</option>
                  </select>
                </label>

                <label className="flex flex-col gap-2 text-sm font-semibold text-white/85">
                  <span className="text-xs tracking-[0.08em] text-white/62 uppercase">
                    {controlsSortLabel}
                  </span>
                  <select
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                    className="h-12 cursor-pointer rounded-2xl border border-white/16 bg-[linear-gradient(165deg,rgba(22,32,58,0.96),rgba(13,19,36,0.98))] px-4 pr-11 text-[0.95rem] text-white/92 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition duration-200 outline-none hover:border-white/30 focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(88,177,255,0.22)]"
                  >
                    <option value="newest">{controlsNewestLabel}</option>
                    <option value="oldest">{controlsOldestLabel}</option>
                  </select>
                </label>
              </div>
            </div>
          </>
        ) : null}

        {isLoading ? (
          <>
            <BlogPostsDisplaySkeleton />
            <BlogPostsPaginationSkeleton />
          </>
        ) : fetchError ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/3 p-8 text-center">
            <p className="text-base text-white/86">{fetchErrorLabel}</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/3 p-8 text-center">
            <p className="text-base text-white/86">{emptyStateLabel}</p>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-white/3 p-8 text-center">
            <p className="text-base text-white/86">{filteredEmptyStateLabel}</p>
          </div>
        ) : (
          <>
            <BlogPostsDisplay posts={paginatedPosts} locale={locale} t={t} />
            <BlogPostsPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              t={t}
            />
          </>
        )}
      </section>
    </>
  );
}

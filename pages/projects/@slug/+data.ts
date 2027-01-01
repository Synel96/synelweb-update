import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { getProjects, type Project } from "@/src/services/projectServices";

type ProjectLink = Pick<Project, "slug" | "name">;

type PageContext = {
  lang?: SupportedLang;
  routeParams?: { slug?: string };
};

export async function data(pageContext: PageContext) {
  const slug = decodeURIComponent(pageContext.routeParams?.slug ?? "").trim();
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const empty = {
    project: null as Project | null,
    previousProject: null as ProjectLink | null,
    nextProject: null as ProjectLink | null,
  };

  try {
    const projects = await getProjects(lang);
    const index = projects.findIndex((item) => item.slug === slug);
    if (index < 0) return { ...empty, fetchError: false, notFound: true };

    const link = (item: Project | undefined): ProjectLink | null =>
      item ? { slug: item.slug, name: item.name } : null;
    return {
      project: projects[index],
      previousProject: link(projects[index - 1]),
      nextProject: link(projects[index + 1]),
      fetchError: false,
      notFound: false,
    };
  } catch {
    return { ...empty, fetchError: true, notFound: false };
  }
}

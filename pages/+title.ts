import type { SupportedLang } from "../src/i18n-config";
import { DEFAULT_LANG } from "../src/i18n-config";
import { getSeoEntry, toPostTitle, toProjectTitle } from "../src/seo";

export default function title(pageContext: {
  urlPathname: string;
  lang?: SupportedLang;
  data?: {
    post?: {
      title?: string;
    } | null;
    project?: { name?: string } | null;
  };
}) {
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const blogPostTitle = pageContext.data?.post?.title?.trim();

  if (blogPostTitle) {
    return toPostTitle(blogPostTitle);
  }

  const projectName = pageContext.data?.project?.name?.trim();
  if (projectName) {
    return toProjectTitle(projectName, lang);
  }

  return getSeoEntry(pageContext.urlPathname, lang).title;
}

import type { SupportedLang } from "../src/i18n-config";
import { DEFAULT_LANG } from "../src/i18n-config";
import { getSeoEntry, toMetaDescription } from "../src/seo";

export default function description(pageContext: {
  urlPathname: string;
  lang?: SupportedLang;
  data?: {
    post?: {
      description?: string;
    } | null;
    project?: { description?: string } | null;
  };
}) {
  const lang = pageContext.lang ?? DEFAULT_LANG;
  const blogPostDescription = pageContext.data?.post?.description?.trim();

  if (blogPostDescription) {
    return toMetaDescription(blogPostDescription);
  }

  const projectDescription = pageContext.data?.project?.description?.trim();
  if (projectDescription) {
    return toMetaDescription(projectDescription);
  }

  return getSeoEntry(pageContext.urlPathname, lang).description;
}

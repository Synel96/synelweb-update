import { SUPPORTED_LANGS } from "@/src/i18n-config";
import { localizePath } from "@/src/localizedRoutes";
import { getProjects } from "@/src/services/projectServices";

// Every project's page in every language.
export async function onBeforePrerenderStart() {
  const routes = new Set<string>();

  for (const lang of SUPPORTED_LANGS) {
    try {
      const projects = await getProjects(lang);
      for (const project of projects) {
        routes.add(localizePath(`/projects/${project.slug}`, lang));
      }
    } catch {
      // Keep the build going if the API is down; the next build adds them.
    }
  }

  return Array.from(routes);
}

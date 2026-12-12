import { DEFAULT_LANG, type SupportedLang } from "@/src/i18n-config";
import { getServiceCards, type AppLang } from "@/src/services/serviceCardsService";

// The website packages and their prices. A backend hiccup at build time leaves
// the list empty; the page refetches it in the browser.
export async function data(pageContext: { lang?: SupportedLang }) {
  const lang = (pageContext.lang ?? DEFAULT_LANG) as AppLang;
  const services = await getServiceCards(lang).catch(() => []);
  return { services: services.filter((service) => service.category === "website") };
}

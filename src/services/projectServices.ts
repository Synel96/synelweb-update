import type { AppLang } from "./serviceCardsService";
import { cloudinaryImageUrl, withCloudinaryAutoParams } from "@/src/cloudinary";
import { resolveApiBaseUrl } from "@/src/apiBaseUrl";
import { fetchWithTimeout } from "@/src/fetchWithTimeout";

type LocalizedText = {
  hu?: string;
  en?: string;
  de?: string;
};

type ScoreItem = {
  label: string;
  value: number;
};

type ProjectStackItem = {
  name: string;
  logo: string;
};

type ApiProject = {
  id: string | number;
  name: string;
  slug?: string;
  stack?: ProjectStackItem[];
  description?: LocalizedText;
  // The project page's long text, in Markdown (may be empty).
  details?: LocalizedText;
  lighthouseMobile?: ScoreItem[];
  lighthouseDesktop?: ScoreItem[];
  liveUrl?: string;
  isActive?: boolean;
  isOwnProject?: boolean;
  order?: number;
  images?: string[];
  previewImage?: string;
  preview_image?: string;
  previewImageUrl?: string;
  preview_image_url?: string;
  image?: string;
  imageUrl?: string;
  cloudinaryUrl?: string;
};

export type Project = {
  id: string;
  // Address of the project's own page (/projects/<slug>), from its name.
  slug: string;
  name: string;
  stack: ProjectStackItem[];
  // Short text for the projects list.
  description: string;
  // Long Markdown text for the project's own page; "" when there is none.
  details: string;
  mobileScores: ScoreItem[];
  desktopScores: ScoreItem[];
  liveUrl: string;
  previewImage: string;
  otherImages: string[];
  order: number;
  // SynelWeb's own project rather than client work (set in the admin).
  isOwnProject: boolean;
};

// "Craft & Bean template demo" → "craft-bean-template-demo"; accents are
// dropped (ő → o) so the address stays plain ASCII.
export function projectSlug(name: string, id: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || id;
}

// The opening sentences of a description, cut at a sentence end (or a word)
// near `max` characters, for the project list.
export function projectExcerpt(description: string, max = 180): string {
  const clean = description.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentenceEnd > max / 2) return cut.slice(0, sentenceEnd + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max).replace(/[\s,;:–-]+$/, "")}…`;
}

const PROJECTS_ENDPOINT = `${resolveApiBaseUrl()}/api/projects/`;

function pickLocalized(text: LocalizedText | undefined, lang: AppLang): string {
  if (!text) return "";
  const candidate = text[lang] ?? text.hu ?? text.en ?? text.de ?? "";
  return candidate.trim();
}

function normalizeImageUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const isAbsoluteUrl = /^https?:\/\//i.test(trimmed);
  if (isAbsoluteUrl) {
    return withCloudinaryAutoParams(trimmed);
  }

  return cloudinaryImageUrl(trimmed);
}

function resolveProjectImages(item: ApiProject): string[] {
  const candidates = [
    ...(Array.isArray(item.images) ? item.images : []),
    item.previewImage,
    item.preview_image,
    item.previewImageUrl,
    item.preview_image_url,
    item.image,
    item.imageUrl,
    item.cloudinaryUrl,
  ];

  const unique = new Set<string>();
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const normalized = normalizeImageUrl(candidate);
    if (!normalized) continue;
    unique.add(normalized);
  }

  return Array.from(unique);
}

export async function getProjects(lang: AppLang): Promise<Project[]> {
  const response = await fetchWithTimeout(PROJECTS_ENDPOINT, {
    headers: {
      "Accept-Language": lang,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch projects.");
  }

  const data = (await response.json()) as ApiProject[];

  return data
    .filter((item) => item.isActive !== false)
    .map((item) => {
      const images = resolveProjectImages(item);
      return {
        id: String(item.id),
        slug: item.slug?.trim() || projectSlug(item.name, String(item.id)),
        name: item.name,
        stack: Array.isArray(item.stack) ? item.stack : [],
        description: pickLocalized(item.description, lang),
        details: pickLocalized(item.details, lang),
        mobileScores: Array.isArray(item.lighthouseMobile) ? item.lighthouseMobile : [],
        desktopScores: Array.isArray(item.lighthouseDesktop) ? item.lighthouseDesktop : [],
        liveUrl: (item.liveUrl || "").trim(),
        isOwnProject: item.isOwnProject === true,
        previewImage: images[0] || "",
        otherImages: images.slice(1),
        // Without an explicit order from the backend, default to newest-first
        // (higher id = more recently added) instead of the id's natural
        // ascending (oldest-first) order.
        order: typeof item.order === "number" ? item.order : -(Number(item.id) || 0),
      };
    })
    .sort((a, b) => a.order - b.order);
}

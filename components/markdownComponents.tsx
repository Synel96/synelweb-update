import { cloudinaryWidthLimitedImageUrl } from "@/src/cloudinary";
import { env } from "@/src/env";

// How Markdown text (blog posts, project pages) is drawn on the site's dark
// theme, for react-markdown's `components`.

// A relative path ("/kapcsolat") or an absolute link back to the site itself
// (post authors sometimes paste the full https://synelweb.hu/... URL) should
// navigate in the same tab like any other internal link; only links that
// actually leave the site belong in a new tab.
function isInternalHref(href: string) {
  return href.startsWith("/") || href.startsWith(env.VITE_SITE_URL);
}

export const markdownComponents = {
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="mt-6 text-xl font-semibold tracking-tight text-white sm:text-2xl">{children}</h2>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="mt-6 text-xl font-semibold tracking-tight text-white sm:text-2xl">{children}</h2>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="mt-5 text-lg font-semibold tracking-tight text-white">{children}</h3>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="mt-4 text-base leading-7 text-white/84 sm:leading-8">{children}</p>
  ),
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => {
    const external = !href || !isInternalHref(href);
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className="text-(--accent) underline underline-offset-2 hover:text-white"
      >
        {children}
      </a>
    );
  },
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-white/84 sm:leading-8">
      {children}
    </ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="mt-4 list-decimal space-y-2 pl-6 text-base leading-7 text-white/84 sm:leading-8">
      {children}
    </ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => <li>{children}</li>,
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="mt-4 border-l-2 border-(--accent)/55 pl-4 text-white/72 italic">
      {children}
    </blockquote>
  ),
  code: ({ className, children }: { className?: string; children?: React.ReactNode }) => {
    const isBlock = Boolean(className);
    if (!isBlock) {
      return (
        <code className="rounded bg-white/10 px-1.5 py-0.5 text-[0.9em] text-(--accent)">
          {children}
        </code>
      );
    }
    return <code className={className}>{children}</code>;
  },
  pre: ({ children }: { children?: React.ReactNode }) => (
    <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-black/40 p-4 text-sm leading-7 text-white/88">
      {children}
    </pre>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full border-collapse text-left text-sm text-white/84">{children}</table>
    </div>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="border-b border-white/12 bg-white/5 px-4 py-2 font-semibold text-white">
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="border-b border-white/8 px-4 py-2">{children}</td>
  ),
  hr: () => <hr className="mt-6 border-white/10" />,
  // An image placed in the text (from the CRM's "Image" button). Markdown puts
  // it inside a paragraph, so it is built from spans; the alt text doubles as
  // its caption. Cloudinary serves it resized for the screen.
  img: ({ src, alt }: { src?: string | Blob; alt?: string }) => {
    if (typeof src !== "string" || !src.trim()) return null;
    const sized = (width: number) => cloudinaryWidthLimitedImageUrl(src, width);
    return (
      <span className="mt-6 mb-2 block">
        <img
          src={sized(1200)}
          srcSet={`${sized(800)} 800w, ${sized(1200)} 1200w, ${sized(1600)} 1600w`}
          sizes="(min-width: 56rem) 52rem, 100vw"
          alt={alt ?? ""}
          loading="lazy"
          decoding="async"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          className="w-full rounded-2xl border border-white/10"
        />
        {alt ? (
          <span className="mt-2 block text-center text-sm leading-6 text-white/60">{alt}</span>
        ) : null}
      </span>
    );
  },
};

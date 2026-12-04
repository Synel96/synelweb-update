import { Skeleton } from "@/components/ui/skeleton";

type BlogPostsDisplaySkeletonProps = {
  count?: number;
};

export default function BlogPostsDisplaySkeleton({ count = 6 }: BlogPostsDisplaySkeletonProps) {
  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-2" data-reveal>
      {Array.from({ length: count }, (_, index) => (
        <article
          key={`blog-post-skeleton-${index}`}
          className="fancy-card overflow-hidden rounded-3xl p-5 sm:p-7"
        >
          <Skeleton className="h-56 w-full rounded-2xl" />

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>

          <div className="mt-4 space-y-3">
            <Skeleton className="h-8 w-[85%]" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[96%]" />
            <Skeleton className="h-4 w-[78%]" />
          </div>

          <div className="mt-6">
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>
        </article>
      ))}
    </div>
  );
}

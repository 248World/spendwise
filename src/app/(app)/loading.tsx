import { Skeleton } from "@/components/ui/panel";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-9 w-80" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

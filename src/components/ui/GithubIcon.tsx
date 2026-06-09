import { cn } from "@/lib/utils";

/** Lucide removed brand icons in v1; keep a local GitHub mark for sidebar/docs links. */
export function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-4 w-4", className)}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-.08.56-.18.84-.28A10.43 10.43 0 0 0 25 4a9.94 9.94 0 0 0-5 1.8 4.8 4.8 0 0 0-8.9 2.9 5.1 5.1 0 0 0 .3 3.3A7.89 7.89 0 0 0 6 9a3.28 3.28 0 0 0 .46 2A3.66 3.66 0 0 0 5 14.5c0 3.2 2.5 4.7 5.8 4.7a9.5 9.5 0 0 1-2.8-.4v.3a4.8 4.8 0 0 0 3.8 4.7 4.95 4.95 0 0 1-4.3 2.5 9.46 9.46 0 0 1-6.3-2.2A14.13 14.13 0 0 0 7.1 25a14 14 0 0 0-3.1.5 9.88 9.88 0 0 0 5.6 2.9 20.06 20.06 0 0 0 7.4 1" />
    </svg>
  );
}

import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";

interface BreadcrumbProps {
  bucketName: string;
  prefix: string;
  onNavigate: (prefix: string) => void;
}

export function Breadcrumb({ bucketName, prefix, onNavigate }: BreadcrumbProps) {
  const segments = prefix.split("/").filter(Boolean);

  return (
    <nav
      className="flex flex-wrap items-center gap-0.5 text-sm text-slate-600 dark:text-slate-300"
      aria-label="Breadcrumb"
    >
      <button
        type="button"
        onClick={() => onNavigate("")}
        className={cn(
          "flex items-center gap-1.5 rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800",
          segments.length === 0 && "font-medium text-slate-900 dark:text-slate-100",
        )}
      >
        <Home className="h-3.5 w-3.5" />
        <span className="truncate max-w-[150px] sm:max-w-none">{bucketName}</span>
      </button>
      {segments.map((seg, idx) => {
        const target = segments.slice(0, idx + 1).join("/") + "/";
        const isLast = idx === segments.length - 1;
        return (
          <div key={target} className="flex items-center gap-0.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600" />
            <button
              type="button"
              onClick={() => onNavigate(target)}
              className={cn(
                "rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800",
                isLast && "font-medium text-slate-900 dark:text-slate-100",
              )}
            >
              <span className="truncate max-w-[150px] inline-block align-bottom">
                {seg}
              </span>
            </button>
          </div>
        );
      })}
    </nav>
  );
}

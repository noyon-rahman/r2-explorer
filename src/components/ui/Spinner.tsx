import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2
      className={cn(
        "h-4 w-4 animate-spin text-slate-400 dark:text-slate-500",
        className,
      )}
    />
  );
}

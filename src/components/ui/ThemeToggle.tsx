import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme, type ThemeMode } from "@/context/ThemeContext";

interface ThemeToggleProps {
  className?: string;
}

const OPTIONS: { mode: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { mode: "light", label: "Light", icon: Sun },
  { mode: "dark", label: "Dark", icon: Moon },
  { mode: "system", label: "System", icon: Monitor },
];

/**
 * Three-way segmented control for the theme. The user can pick light, dark,
 * or "follow system". Designed to feel familiar to GitHub / Linear users.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { mode, setMode } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn(
        "inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800",
        className,
      )}
    >
      {OPTIONS.map((opt) => {
        const active = mode === opt.mode;
        const Icon = opt.icon;
        return (
          <button
            key={opt.mode}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${opt.label} mode`}
            title={`${opt.label} mode`}
            onClick={() => setMode(opt.mode)}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-md transition cursor-pointer",
              active
                ? "bg-brand-50 text-brand-700 dark:bg-slate-700 dark:text-brand-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}

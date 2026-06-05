import { forwardRef, type InputHTMLAttributes } from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  indeterminate?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox({ className, indeterminate, checked, ...rest }, ref) {
    const showIndet = !!indeterminate && !checked;
    return (
      <span
        className={cn(
          "relative inline-flex h-4 w-4 items-center justify-center rounded border",
          checked || showIndet
            ? "border-brand-600 bg-brand-600 dark:border-brand-500 dark:bg-brand-500"
            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800",
          className,
        )}
      >
        <input
          ref={ref}
          type="checkbox"
          className="absolute inset-0 cursor-pointer opacity-0"
          checked={!!checked}
          {...rest}
        />
        {checked ? (
          <Check className="h-3 w-3 text-white" strokeWidth={3} />
        ) : showIndet ? (
          <Minus className="h-3 w-3 text-white" strokeWidth={3} />
        ) : null}
      </span>
    );
  },
);

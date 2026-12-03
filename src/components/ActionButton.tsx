import React from "react";
import { Check, Loader2 } from "lucide-react";

export type ActionButtonVariant =
  | "primary"
  | "cyan"
  | "success"
  | "warning"
  | "danger"
  | "outline";

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
  success?: boolean;
  successLabel?: string;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary:
    "bg-[#0A192F] text-white hover:bg-[#132B4D] focus-visible:ring-cyan-500",
  cyan:
    "bg-cyan-600 text-white hover:bg-cyan-700 focus-visible:ring-cyan-400",
  success:
    "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-400",
  warning:
    "bg-orange-600 text-white hover:bg-orange-700 focus-visible:ring-orange-400",
  danger:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-400",
  outline:
    "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-cyan-500",
};

/**
 * Reusable action button for important operational workflows.
 * Provides consistent hover elevation (150-200ms), subtle active press scale (0.98),
 * inline loading spinner with duplicate-submit protection, and brief success checkmark.
 * Respects prefers-reduced-motion via .aurora-action-btn and motion-reduce utilities.
 */
export function ActionButton({
  variant = "primary",
  loading = false,
  loadingLabel,
  success = false,
  successLabel,
  icon,
  children,
  disabled,
  className = "",
  ...rest
}: ActionButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      {...rest}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`aurora-action-btn inline-flex items-center justify-center gap-1.5 font-semibold transition-all duration-150 ease-out hover:-translate-y-[0.5px] hover:shadow-md active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-55 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {loading ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
          <span>{loadingLabel || children}</span>
        </>
      ) : success ? (
        <>
          <Check className="h-3.5 w-3.5" />
          <span>{successLabel || children}</span>
        </>
      ) : (
        <>
          {icon}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}

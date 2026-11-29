import type { ReactNode } from "react"
import { formatPrice } from "@/data/catalog"
import { cn } from "@/components/ui/cn"

export function SummaryRow({ label, value, strong, tone, className }: { label: string; value: ReactNode; strong?: boolean; tone?: "moss"; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "text-lg font-medium" : "text-[0.9375rem] text-ink-2", className)}>
      <dt className={strong ? "font-display text-xl font-normal" : undefined}>{label}</dt>
      <dd className={cn("tabular-nums", strong && "text-ink", tone === "moss" && "text-moss")}>{value}</dd>
    </div>
  )
}

export function FreeShippingBar({ subtotal, threshold }: { subtotal: number; threshold: number }) {
  const remaining = Math.max(0, threshold - subtotal)
  const pct = Math.min(100, Math.round((subtotal / threshold) * 100))
  return (
    <div className="rounded-2xl bg-paper-2 px-4 py-3.5">
      <p className="text-sm" aria-live="polite">
        {remaining > 0 ? (
          <>
            You&rsquo;re <strong className="font-semibold tabular-nums">{formatPrice(remaining)}</strong> away from free shipping.
          </>
        ) : (
          <span className="text-moss">Your order qualifies for free standard shipping.</span>
        )}
      </p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-paper-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to free shipping">
        <div className={cn("h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]", remaining > 0 ? "bg-clay" : "bg-moss")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

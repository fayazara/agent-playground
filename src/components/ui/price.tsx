import { formatPrice } from "@/data/catalog"
import { cn } from "./cn"

export function Price({
  cents,
  compareAt,
  from,
  className,
}: {
  cents: number
  compareAt?: number
  from?: boolean
  className?: string
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2 tabular-nums", className)}>
      {from ? <span className="text-[0.85em] text-ink-3">From</span> : null}
      <span className={compareAt ? "text-clay-dark" : undefined}>{formatPrice(cents)}</span>
      {compareAt ? (
        <s className="text-[0.85em] text-ink-3" aria-label={`Was ${formatPrice(compareAt)}`}>
          {formatPrice(compareAt)}
        </s>
      ) : null}
    </span>
  )
}

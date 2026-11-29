import { StarIcon } from "@phosphor-icons/react"
import { cn } from "./cn"

export function Rating({
  value,
  count,
  size = 14,
  className,
}: {
  value: number
  count?: number
  size?: number
  className?: string
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-sm text-ink-2", className)}
      role="img"
      aria-label={`Rated ${value.toFixed(1)} out of 5${count != null ? ` from ${count} reviews` : ""}`}
    >
      <span className="inline-flex gap-0.5 text-clay" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = Math.max(0, Math.min(1, value - (i - 1)))
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <StarIcon size={size} weight="regular" className="absolute inset-0 opacity-40" />
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <StarIcon size={size} weight="fill" />
              </span>
            </span>
          )
        })}
      </span>
      {count != null ? (
        <span className="tabular-nums" aria-hidden>
          {value.toFixed(1)} <span className="text-ink-3">({count})</span>
        </span>
      ) : null}
    </span>
  )
}

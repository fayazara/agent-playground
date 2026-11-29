import type { ElementType, ReactNode } from "react"
import { cn } from "./cn"

export function Container({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: ElementType }) {
  return <Tag className={cn("mx-auto w-full max-w-[1280px] px-5 sm:px-8", className)}>{children}</Tag>
}

export function SectionHeading({
  eyebrow,
  title,
  action,
  className,
}: {
  eyebrow?: string
  title: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("mb-8 flex items-end justify-between gap-4", className)}>
      <div>
        {eyebrow ? <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-clay-dark">{eyebrow}</p> : null}
        <h2 className="font-display text-3xl leading-tight sm:text-4xl">{title}</h2>
      </div>
      {action}
    </div>
  )
}

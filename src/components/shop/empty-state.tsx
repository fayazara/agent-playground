import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { categories } from "@/data/catalog"

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-paper-2 px-8 py-14 text-center">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 text-ink-2">{body}</p>
      {children}
    </div>
  )
}

export function CategoryChips() {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      {categories.map((c) => (
        <Link
          key={c.slug}
          to="/c/$category"
          params={{ category: c.slug }}
          className="inline-flex h-11 items-center rounded-full bg-card px-4 text-sm shadow-[inset_0_0_0_1px_var(--color-line)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-paper active:scale-[0.96]"
        >
          {c.name}
        </Link>
      ))}
    </div>
  )
}

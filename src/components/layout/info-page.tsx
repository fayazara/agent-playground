import type { ReactNode } from "react"
import { Container } from "@/components/ui/container"

export function InfoPage({ eyebrow, title, intro, children, wide }: { eyebrow: string; title: string; intro?: string; children: ReactNode; wide?: boolean }) {
  return (
    <Container className="pt-12 sm:pt-20">
      <header className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-clay-dark">{eyebrow}</p>
        <h1 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">{title}</h1>
        {intro ? <p className="mt-5 text-lg leading-relaxed text-ink-2">{intro}</p> : null}
      </header>
      <div className={`prose-info mt-10 ${wide ? "" : "max-w-2xl"}`}>{children}</div>
    </Container>
  )
}

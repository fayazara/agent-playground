import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { CheckCircleIcon, XIcon } from "@phosphor-icons/react"
import { formatPrice } from "@/data/catalog"
import { buttonClass } from "@/components/ui/button"
import { cn } from "@/components/ui/cn"

export interface BagNotice {
  name: string
  variantLabel: string
  image: string
  price: number
  quantity: number
}

interface BagContextValue {
  notice: BagNotice | null
  show(n: BagNotice): void
  close(): void
}

const BagContext = createContext<BagContextValue>({ notice: null, show: () => {}, close: () => {} })
export const useBag = () => useContext(BagContext)

export function BagProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<BagNotice | null>(null)
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const show = useCallback((n: BagNotice) => {
    clearTimeout(closeTimer.current)
    setNotice(n)
    // next frame so the closed state paints first and the transition runs
    requestAnimationFrame(() => setOpen(true))
  }, [])
  const close = useCallback(() => {
    setOpen(false)
    closeTimer.current = setTimeout(() => setNotice(null), 340)
  }, [])

  const value = useMemo(() => ({ notice, show, close }), [notice, show, close])
  return (
    <BagContext.Provider value={value}>
      {children}
      <BagDrawer notice={notice} open={open} onClose={close} />
    </BagContext.Provider>
  )
}

function BagDrawer({ notice, open, onClose }: { notice: BagNotice | null; open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!notice) return null
  return (
    <div className={cn("fixed inset-0 z-50", open && "drawer-open")} role="dialog" aria-modal="true" aria-label="Added to your bag">
      <button aria-label="Close" tabIndex={-1} onClick={onClose} className="drawer-scrim absolute inset-0 bg-ink/35 backdrop-blur-[2px]" />
      <div className="drawer-panel absolute top-0 right-0 flex h-full w-full max-w-[420px] flex-col bg-paper p-6 shadow-[var(--shadow-pop)]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[0.9375rem] font-medium">
            <CheckCircleIcon size={20} weight="fill" className="text-moss" />
            Added to your bag
          </p>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Close"
            className="relative -mr-2 grid size-10 place-items-center rounded-full text-ink-2 transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-paper-2 active:scale-[0.96]"
          >
            <XIcon size={18} />
          </button>
        </div>
        <div className="mt-6 flex gap-4 rounded-2xl bg-card p-2 shadow-[var(--shadow-card)]">
          <img src={notice.image} alt="" className="img-outline aspect-[4/3] w-28 rounded-xl bg-paper-2 object-cover" />
          <div className="min-w-0 flex-1 py-1 pr-2">
            <p className="font-display truncate text-lg leading-snug">{notice.name}</p>
            <p className="mt-0.5 text-sm text-ink-2">{notice.variantLabel}</p>
            <p className="mt-2 text-sm tabular-nums text-ink-2">
              Qty {notice.quantity} · {formatPrice(notice.price * notice.quantity)}
            </p>
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <Link to="/checkout" onClick={onClose} className={buttonClass({ variant: "primary", size: "lg", full: true })}>
            Checkout
          </Link>
          <Link to="/cart" onClick={onClose} className={buttonClass({ variant: "secondary", size: "lg", full: true })}>
            View bag
          </Link>
          <button onClick={onClose} className="h-11 text-sm text-ink-2 underline underline-offset-4 hover:text-ink">
            Keep browsing
          </button>
        </div>
      </div>
    </div>
  )
}

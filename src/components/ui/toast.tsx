import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react"
import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react"
import { cn } from "./cn"

type Tone = "success" | "error"
interface ToastItem {
  id: number
  message: string
  tone: Tone
  leaving: boolean
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const toast = useCallback((message: string, tone: Tone = "success") => {
    const id = nextId.current++
    setItems((prev) => [...prev.slice(-2), { id, message, tone, leaving: false }])
    setTimeout(() => setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))), 3600)
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3900)
  }, [])

  const value = useMemo(() => toast, [toast])
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              "toast-item pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-ink py-3 pr-5 pl-4 text-sm text-paper shadow-[var(--shadow-pop)]",
              t.leaving && "toast-leave",
            )}
          >
            {t.tone === "success" ? (
              <CheckCircleIcon size={18} weight="fill" className="shrink-0 text-[#a9c08a]" />
            ) : (
              <WarningCircleIcon size={18} weight="fill" className="shrink-0 text-[#e8a98c]" />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

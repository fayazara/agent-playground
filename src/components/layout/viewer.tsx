import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { getViewer } from "@/server/fns/auth"

export interface ViewerUser {
  id: string
  name: string
  firstName: string
  email: string
  totpEnabled: boolean
  createdAt: string
}

export interface ViewerState {
  user: ViewerUser | null
  cartCount: number
}

export interface Viewer extends ViewerState {
  /** Re-reads the signed-in user and cart count from the server. */
  refresh(): Promise<void>
  /** Optimistically bump the header count while a refresh is in flight. */
  adjustCart(delta: number): void
  setCartCount(n: number): void
}

/** Backend `getViewer()` server function. Also used by the root route so the first paint is correct. */
export async function loadViewer(): Promise<ViewerState> {
  const v = await getViewer()
  return { user: v.user, cartCount: v.cartCount }
}

const ViewerContext = createContext<Viewer>({
  user: null,
  cartCount: 0,
  refresh: async () => {},
  adjustCart: () => {},
  setCartCount: () => {},
})

export function ViewerProvider({ initial, children }: { initial: ViewerState; children: ReactNode }) {
  const [state, setState] = useState<ViewerState>(initial)

  // The root route re-reads the viewer on every navigation; follow it.
  useEffect(() => setState(initial), [initial])

  const refresh = useCallback(async () => {
    try {
      setState(await loadViewer())
    } catch {
      /* keep what we have */
    }
  }, [])
  const adjustCart = useCallback((delta: number) => {
    setState((prev) => ({ ...prev, cartCount: Math.max(0, prev.cartCount + delta) }))
  }, [])
  const setCartCount = useCallback((n: number) => {
    setState((prev) => ({ ...prev, cartCount: Math.max(0, n) }))
  }, [])

  useEffect(() => {
    const onFocus = () => void refresh()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [refresh])

  const value = useMemo(() => ({ ...state, refresh, adjustCart, setCartCount }), [state, refresh, adjustCart, setCartCount])
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>
}

export function useViewer(): Viewer {
  return useContext(ViewerContext)
}

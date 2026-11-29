import { useCallback, useState } from "react"
import { useViewer } from "@/components/layout/viewer"
import { useBag, type BagNotice } from "./bag-drawer"
import { addToCart as addToCartFn } from "@/server/fns/cart"
import { errMsg } from "@/components/commerce/format"

export type AddToCartResult = { ok: true } | { ok: false; error: string }

/** Adds a SKU to the visitor's bag through the cart server function. */
export async function addToCart(sku: string, qty: number): Promise<AddToCartResult> {
  try {
    await addToCartFn({ data: { sku, qty } })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errMsg(e, "We couldn't add that to your bag. Please try again.") }
  }
}

/** Add, refresh the viewer (cart count) and open the bag confirmation. */
export function useAddToCart() {
  const { refresh, adjustCart } = useViewer()
  const { show } = useBag()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const add = useCallback(
    async (sku: string, qty: number, notice: Omit<BagNotice, "quantity">) => {
      setPending(true)
      setError(null)
      const result = await addToCart(sku, qty)
      if (result.ok) {
        adjustCart(qty)
        await refresh()
        show({ ...notice, quantity: qty })
      } else {
        setError(result.error)
      }
      setPending(false)
      return result.ok
    },
    [refresh, adjustCart, show],
  )
  return { add, pending, error }
}

export type ShopErrorCode =
  | "invalid_request"
  | "unauthorized"
  | "two_factor_required"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "out_of_stock"
  | "payment_declined"
  | "insufficient_funds"
  | "limit_exceeded"
  | "locked"

const STATUS: Record<ShopErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  two_factor_required: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  out_of_stock: 409,
  payment_declined: 402,
  insufficient_funds: 402,
  limit_exceeded: 403,
  locked: 423,
}

/** Expected, user-facing failure. `message` is always safe to show to a customer or an agent. */
export class ShopError extends Error {
  readonly code: ShopErrorCode
  readonly status: number
  constructor(code: ShopErrorCode, message: string) {
    super(message)
    this.name = "ShopError"
    this.code = code
    this.status = STATUS[code]
  }
}

export const newId = () => crypto.randomUUID()

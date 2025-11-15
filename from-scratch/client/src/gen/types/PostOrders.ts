import type { Order } from './Order.ts'
import type { OrderPost } from './OrderPost.ts'

/**
 * @description Default Response
 * @example [object Object]
 */
export type PostOrders201 = Order

/**
 * @example [object Object]
 */
export type PostOrdersMutationRequest = OrderPost

export type PostOrdersMutationResponse = PostOrders201

export type PostOrdersMutation = {
  Response: PostOrders201
  Request: PostOrdersMutationRequest
  Errors: any
}
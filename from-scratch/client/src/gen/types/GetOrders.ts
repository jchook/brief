import type { Document } from './Document.ts'
import type { Examination } from './Examination.ts'
import type { Order } from './Order.ts'

/**
 * @description Default Response
 */
export type GetOrders200 = (Order & {
  /**
   * @type array
   */
  documents: Document[]
  /**
   * @type array
   */
  examinations: Examination[]
})[]

export type GetOrdersQueryResponse = GetOrders200

export type GetOrdersQuery = {
  Response: GetOrders200
  Errors: any
}
import type { Document } from './Document.ts'
import type { ExaminationWithArtifacts } from './ExaminationWithArtifacts.ts'
import type { IdParam } from './IdParam.ts'
import type { Order } from './Order.ts'

export type GetOrdersIdPathParams = {
  /**
   * @type integer
   */
  id: IdParam
}

/**
 * @description Default Response
 */
export type GetOrdersId200 = Order & {
  /**
   * @type array
   */
  documents: Document[]
  /**
   * @type array
   */
  examinations: ExaminationWithArtifacts[]
}

export type GetOrdersIdQueryResponse = GetOrdersId200

export type GetOrdersIdQuery = {
  Response: GetOrdersId200
  PathParams: GetOrdersIdPathParams
  Errors: any
}
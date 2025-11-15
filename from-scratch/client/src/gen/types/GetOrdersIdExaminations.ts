import type { ExaminationWithArtifacts } from './ExaminationWithArtifacts.ts'
import type { IdParam } from './IdParam.ts'

export type GetOrdersIdExaminationsPathParams = {
  /**
   * @type integer
   */
  id: IdParam
}

/**
 * @description Default Response
 */
export type GetOrdersIdExaminations200 = ExaminationWithArtifacts[]

export type GetOrdersIdExaminationsQueryResponse = GetOrdersIdExaminations200

export type GetOrdersIdExaminationsQuery = {
  Response: GetOrdersIdExaminations200
  PathParams: GetOrdersIdExaminationsPathParams
  Errors: any
}
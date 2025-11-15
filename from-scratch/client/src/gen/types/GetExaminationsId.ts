import type { ExaminationWithArtifactsWithData } from './ExaminationWithArtifactsWithData.ts'
import type { IdParam } from './IdParam.ts'

export type GetExaminationsIdPathParams = {
  /**
   * @type integer
   */
  id: IdParam
}

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetExaminationsId200 = ExaminationWithArtifactsWithData

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetExaminationsId400 = {
  /**
   * @type string
   */
  error: string
}

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetExaminationsId404 = {
  /**
   * @type string
   */
  error: string
}

export type GetExaminationsIdQueryResponse = GetExaminationsId200

export type GetExaminationsIdQuery = {
  Response: GetExaminationsId200
  PathParams: GetExaminationsIdPathParams
  Errors: GetExaminationsId400 | GetExaminationsId404
}
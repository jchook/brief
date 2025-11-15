import type { Binary } from './Binary.ts'
import type { IdParam } from './IdParam.ts'

export type GetDocumentsIdFilePathParams = {
  /**
   * @type integer
   */
  id: IdParam
}

/**
 * @description Raw file bytes
 */
export type GetDocumentsIdFile200 = Binary

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetDocumentsIdFile404 = {
  /**
   * @type string
   */
  error: string
}

export type GetDocumentsIdFileQueryResponse = GetDocumentsIdFile200

export type GetDocumentsIdFileQuery = {
  Response: GetDocumentsIdFile200
  PathParams: GetDocumentsIdFilePathParams
  Errors: GetDocumentsIdFile404
}
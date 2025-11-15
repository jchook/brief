import type { ArtifactWithData } from './ArtifactWithData.ts'
import type { IdParam } from './IdParam.ts'

export type GetArtifactsIdPathParams = {
  /**
   * @type integer
   */
  id: IdParam
}

/**
 * @description Default Response
 */
export type GetArtifactsId200 = ArtifactWithData

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetArtifactsId400 = {
  /**
   * @type string
   */
  error: string
}

/**
 * @description Default Response
 * @example [object Object]
 */
export type GetArtifactsId404 = {
  /**
   * @type string
   */
  error: string
}

export type GetArtifactsIdQueryResponse = GetArtifactsId200

export type GetArtifactsIdQuery = {
  Response: GetArtifactsId200
  PathParams: GetArtifactsIdPathParams
  Errors: GetArtifactsId400 | GetArtifactsId404
}
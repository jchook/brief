import type { ArtifactWithData } from './ArtifactWithData.ts'
import type { Id } from './Id.ts'

export const examinationWithArtifactsWithDataStatusEnum = {
  created: 'created',
  queued: 'queued',
  processing: 'processing',
  completed: 'completed',
  error: 'error',
} as const

export type ExaminationWithArtifactsWithDataStatusEnum =
  (typeof examinationWithArtifactsWithDataStatusEnum)[keyof typeof examinationWithArtifactsWithDataStatusEnum]

/**
 * @example [object Object]
 */
export type ExaminationWithArtifactsWithData = {
  /**
   * @type integer
   */
  id: Id
  /**
   * @minLength -2147483648
   * @maxLength 2147483647
   * @type integer
   */
  orderId: number
  /**
   * @maxLength 255
   * @type string
   */
  method: string
  /**
   * @type string
   */
  status: ExaminationWithArtifactsWithDataStatusEnum
  /**
   * @type string
   */
  statusMessage: string | null
  /**
   * @type string
   */
  createdAt: string
  /**
   * @type array
   */
  artifacts: ArtifactWithData[]
}
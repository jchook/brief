import type { Examination } from './Examination.ts'

/**
 * @description Default Response
 * @example [object Object]
 */
export type PostExaminations201 = Examination

export const postExaminationsMutationRequestStatusEnum = {
  created: 'created',
  queued: 'queued',
  processing: 'processing',
  completed: 'completed',
  error: 'error',
} as const

export type PostExaminationsMutationRequestStatusEnum =
  (typeof postExaminationsMutationRequestStatusEnum)[keyof typeof postExaminationsMutationRequestStatusEnum]

/**
 * @example [object Object]
 */
export type PostExaminationsMutationRequest = {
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
   * @type string | undefined
   */
  status?: PostExaminationsMutationRequestStatusEnum
  /**
   * @type string | undefined
   */
  statusMessage?: string | null
  /**
   * @type string | undefined
   */
  createdAt?: string
}

export type PostExaminationsMutationResponse = PostExaminations201

export type PostExaminationsMutation = {
  Response: PostExaminations201
  Request: PostExaminationsMutationRequest
  Errors: any
}
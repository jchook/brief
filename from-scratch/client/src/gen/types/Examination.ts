import type { Id } from './Id.ts'

export const examinationStatusEnum = {
  created: 'created',
  queued: 'queued',
  processing: 'processing',
  completed: 'completed',
  error: 'error',
} as const

export type ExaminationStatusEnum = (typeof examinationStatusEnum)[keyof typeof examinationStatusEnum]

/**
 * @example [object Object]
 */
export type Examination = {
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
  status: ExaminationStatusEnum
  /**
   * @type string
   */
  statusMessage: string | null
  /**
   * @type string
   */
  createdAt: string
}
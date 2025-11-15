import type { Id } from './Id.ts'

export const documentStorageTypeEnum = {
  local: 'local',
  s3: 's3',
} as const

export type DocumentStorageTypeEnum = (typeof documentStorageTypeEnum)[keyof typeof documentStorageTypeEnum]

/**
 * @example [object Object]
 */
export type Document = {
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
  filename: string
  /**
   * @maxLength 127
   * @type string
   */
  mimetype: string | null
  /**
   * @minLength -2147483648
   * @maxLength 2147483647
   * @type integer
   */
  size: number | null
  /**
   * @type string
   */
  uploadedAt: string
  /**
   * @maxLength 2048
   * @type string
   */
  storagePath: string
  /**
   * @type string
   */
  storageType: DocumentStorageTypeEnum
}
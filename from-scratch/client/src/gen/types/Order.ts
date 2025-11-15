import type { Id } from './Id.ts'

/**
 * @example [object Object]
 */
export type Order = {
  /**
   * @type integer
   */
  id: Id
  /**
   * @maxLength 255
   * @type string
   */
  name: string
  /**
   * @maxLength 255
   * @type string
   */
  description: string
  /**
   * @maxLength 127
   * @type string
   */
  location: string
  /**
   * @type string
   */
  createdAt: string
}
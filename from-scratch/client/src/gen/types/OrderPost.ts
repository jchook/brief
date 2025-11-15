/**
 * @example [object Object]
 */
export type OrderPost = {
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
   * @type string | undefined
   */
  createdAt?: string
}
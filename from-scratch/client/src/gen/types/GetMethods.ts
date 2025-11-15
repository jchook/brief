/**
 * @description Default Response
 */
export type GetMethods200 = {
  /**
   * @type string
   */
  key: string
  /**
   * @type string
   */
  name: string
  /**
   * @type string
   */
  description: string
  /**
   * @type string
   */
  version: string
}[]

export type GetMethodsQueryResponse = GetMethods200

export type GetMethodsQuery = {
  Response: GetMethods200
  Errors: any
}
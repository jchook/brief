/**
 * @description Default Response
 */
export type GetMetaInfo200 = {
  /**
   * @default "Madison AI Platform"
   * @type string
   */
  name: string
  /**
   * @default "/mnt/documents"
   * @type string
   */
  documentStore: string
  /**
   * @default "/mnt/artifacts"
   * @type string
   */
  artifactStore: string
  /**
   * @minLength 1048576
   * @maxLength 1073741824
   * @default 52428800
   * @type number
   */
  uploadFileSizeLimit: number
  /**
   * @default ""
   * @type string
   */
  version: string
}

export type GetMetaInfoQueryResponse = GetMetaInfo200

export type GetMetaInfoQuery = {
  Response: GetMetaInfo200
  Errors: any
}
import type { Document } from './Document.ts'

export type PostDocumentsQueryParams = {
  /**
   * @type integer
   */
  orderId: number
}

/**
 * @description Default Response
 */
export type PostDocuments200 = {
  /**
   * @type string
   */
  message: string
  /**
   * @type array
   */
  documents: Document[]
}

export type PostDocumentsMutationResponse = PostDocuments200

export type PostDocumentsMutation = {
  Response: PostDocuments200
  QueryParams: PostDocumentsQueryParams
  Errors: any
}
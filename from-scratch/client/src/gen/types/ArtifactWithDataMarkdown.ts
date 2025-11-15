import type { Id } from './Id.ts'

export const artifactWithDataMarkdownFormatKeyEnum = {
  markdown: 'markdown',
} as const

export type ArtifactWithDataMarkdownFormatKeyEnum = (typeof artifactWithDataMarkdownFormatKeyEnum)[keyof typeof artifactWithDataMarkdownFormatKeyEnum]

/**
 * @example [object Object]
 */
export type ArtifactWithDataMarkdown = {
  /**
   * @type integer
   */
  id: Id
  /**
   * @minLength -2147483648
   * @maxLength 2147483647
   * @type integer
   */
  examinationId: number
  /**
   * @type string
   */
  formatKey: ArtifactWithDataMarkdownFormatKeyEnum
  /**
   * @type string
   */
  path: string
  /**
   * @type string
   */
  createdAt: string
  /**
   * @type string
   */
  data: string
}
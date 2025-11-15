import type { Id } from './Id.ts'

export const artifactFormatKeyEnum = {
  refinanceOrderReport: 'refinanceOrderReport',
  markdown: 'markdown',
} as const

export type ArtifactFormatKeyEnum = (typeof artifactFormatKeyEnum)[keyof typeof artifactFormatKeyEnum]

/**
 * @example [object Object]
 */
export type Artifact = {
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
  formatKey: ArtifactFormatKeyEnum
  /**
   * @type string
   */
  path: string
  /**
   * @type string
   */
  createdAt: string
}
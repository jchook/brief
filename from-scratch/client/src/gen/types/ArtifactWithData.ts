import type { ArtifactWithDataMarkdown } from './ArtifactWithDataMarkdown.ts'
import type { ArtifactWithDataRefinanceOrderReport } from './ArtifactWithDataRefinanceOrderReport.ts'

export const artifactWithDataFormatKeyEnum = {
  refinanceOrderReport: 'refinanceOrderReport',
  markdown: 'markdown',
} as const

export type ArtifactWithDataFormatKeyEnum = (typeof artifactWithDataFormatKeyEnum)[keyof typeof artifactWithDataFormatKeyEnum]

export type ArtifactWithData =
  | (ArtifactWithDataRefinanceOrderReport & {
      formatKey?: ArtifactWithDataFormatKeyEnum
    })
  | (ArtifactWithDataMarkdown & {
      formatKey?: ArtifactWithDataFormatKeyEnum
    })
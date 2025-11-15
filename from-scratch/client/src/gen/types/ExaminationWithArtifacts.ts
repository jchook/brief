import type { Artifact } from './Artifact.ts'
import type { Examination } from './Examination.ts'

export type ExaminationWithArtifacts = Examination & {
  /**
   * @type array
   */
  artifacts: Artifact[]
}
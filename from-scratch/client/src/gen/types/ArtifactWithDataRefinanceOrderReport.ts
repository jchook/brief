import type { Id } from './Id.ts'

export const artifactWithDataRefinanceOrderReportFormatKeyEnum = {
  refinanceOrderReport: 'refinanceOrderReport',
} as const

export type ArtifactWithDataRefinanceOrderReportFormatKeyEnum =
  (typeof artifactWithDataRefinanceOrderReportFormatKeyEnum)[keyof typeof artifactWithDataRefinanceOrderReportFormatKeyEnum]

/**
 * @example [object Object]
 */
export type ArtifactWithDataRefinanceOrderReport = {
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
  formatKey: ArtifactWithDataRefinanceOrderReportFormatKeyEnum
  /**
   * @type string
   */
  path: string
  /**
   * @type string
   */
  createdAt: string
  /**
   * @type object
   */
  data: {
    /**
     * @type object
     */
    meta: {
      /**
       * @type string
       */
      title: string
      /**
       * @type string
       */
      location: string
    }
    /**
     * @type object
     */
    names: {
      /**
       * @type string
       */
      order: string
      /**
       * @type string
       */
      report: string
      /**
       * @type string
       */
      deed: string
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
    /**
     * @type object
     */
    addresses: {
      /**
       * @type string
       */
      order: string
      /**
       * @type string
       */
      report: string
      /**
       * @type string
       */
      deed: string
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
    /**
     * @type object
     */
    counties: {
      /**
       * @type string
       */
      order: string
      /**
       * @type string
       */
      report: string
      /**
       * @type string
       */
      deed: string
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
    /**
     * @type object
     */
    legal_description: {
      /**
       * @type string
       */
      report: string
      /**
       * @type string
       */
      deed: string
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
    /**
     * @type object
     */
    current_deed: {
      /**
       * @type object
       */
      deed_history: {
        /**
         * @type string
         */
        recipient: string
        /**
         * @type string
         */
        grantor: string
        /**
         * @type string
         */
        date: string
        /**
         * @type string
         */
        book_page: string
      }
      /**
       * @type object
       */
      deed: {
        /**
         * @type string
         */
        recipient: string
        /**
         * @type string
         */
        grantor: string
        /**
         * @type string
         */
        date: string
        /**
         * @type string
         */
        book_page: string
      }
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
    /**
     * @type object
     */
    judgements: {
      /**
       * @type object
       */
      analysis: {
        /**
         * @type string
         */
        result: string
        /**
         * @type string
         */
        reason: string
      }
    }
  }
}
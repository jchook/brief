import client from 'src/api/client'
import type { PostDocumentsMutationResponse, PostDocumentsQueryParams } from '../types/PostDocuments.ts'
import type { UseMutationOptions } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { useMutation } from '@tanstack/react-query'

export const postDocumentsMutationKey = () => [{ url: '/documents' }] as const

export type PostDocumentsMutationKey = ReturnType<typeof postDocumentsMutationKey>

/**
 * @description Upload documents for an order
 * {@link /documents}
 */
export async function postDocuments(params: PostDocumentsQueryParams, config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<PostDocumentsMutationResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'POST',
    url: `/documents`,
    baseURL: '/v1',
    params,
    ...requestConfig,
  })
  return res.data
}

/**
 * @description Upload documents for an order
 * {@link /documents}
 */
export function usePostDocuments<TContext>(
  options: {
    mutation?: UseMutationOptions<PostDocumentsMutationResponse, ResponseErrorConfig<Error>, { params: PostDocumentsQueryParams }, TContext>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { mutation: mutationOptions, client: config = {} } = options ?? {}
  const mutationKey = mutationOptions?.mutationKey ?? postDocumentsMutationKey()

  return useMutation<PostDocumentsMutationResponse, ResponseErrorConfig<Error>, { params: PostDocumentsQueryParams }, TContext>({
    mutationFn: async ({ params }) => {
      return postDocuments(params, config)
    },
    mutationKey,
    ...mutationOptions,
  })
}
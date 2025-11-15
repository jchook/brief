import client from 'src/api/client'
import type { PostExaminationsMutationRequest, PostExaminationsMutationResponse } from '../types/PostExaminations.ts'
import type { UseMutationOptions } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { useMutation } from '@tanstack/react-query'

export const postExaminationsMutationKey = () => [{ url: '/examinations' }] as const

export type PostExaminationsMutationKey = ReturnType<typeof postExaminationsMutationKey>

/**
 * @description Create a new examination
 * {@link /examinations}
 */
export async function postExaminations(
  data: PostExaminationsMutationRequest,
  config: Partial<RequestConfig<PostExaminationsMutationRequest>> & { client?: typeof client } = {},
) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<PostExaminationsMutationResponse, ResponseErrorConfig<Error>, PostExaminationsMutationRequest>({
    method: 'POST',
    url: `/examinations`,
    baseURL: '/v1',
    data,
    ...requestConfig,
  })
  return res.data
}

/**
 * @description Create a new examination
 * {@link /examinations}
 */
export function usePostExaminations<TContext>(
  options: {
    mutation?: UseMutationOptions<PostExaminationsMutationResponse, ResponseErrorConfig<Error>, { data: PostExaminationsMutationRequest }, TContext>
    client?: Partial<RequestConfig<PostExaminationsMutationRequest>> & { client?: typeof client }
  } = {},
) {
  const { mutation: mutationOptions, client: config = {} } = options ?? {}
  const mutationKey = mutationOptions?.mutationKey ?? postExaminationsMutationKey()

  return useMutation<PostExaminationsMutationResponse, ResponseErrorConfig<Error>, { data: PostExaminationsMutationRequest }, TContext>({
    mutationFn: async ({ data }) => {
      return postExaminations(data, config)
    },
    mutationKey,
    ...mutationOptions,
  })
}
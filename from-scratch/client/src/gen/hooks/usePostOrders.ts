import client from 'src/api/client'
import type { PostOrdersMutationRequest, PostOrdersMutationResponse } from '../types/PostOrders.ts'
import type { UseMutationOptions } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { useMutation } from '@tanstack/react-query'

export const postOrdersMutationKey = () => [{ url: '/orders' }] as const

export type PostOrdersMutationKey = ReturnType<typeof postOrdersMutationKey>

/**
 * @description Create a new order
 * {@link /orders}
 */
export async function postOrders(data: PostOrdersMutationRequest, config: Partial<RequestConfig<PostOrdersMutationRequest>> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<PostOrdersMutationResponse, ResponseErrorConfig<Error>, PostOrdersMutationRequest>({
    method: 'POST',
    url: `/orders`,
    baseURL: '/v1',
    data,
    ...requestConfig,
  })
  return res.data
}

/**
 * @description Create a new order
 * {@link /orders}
 */
export function usePostOrders<TContext>(
  options: {
    mutation?: UseMutationOptions<PostOrdersMutationResponse, ResponseErrorConfig<Error>, { data: PostOrdersMutationRequest }, TContext>
    client?: Partial<RequestConfig<PostOrdersMutationRequest>> & { client?: typeof client }
  } = {},
) {
  const { mutation: mutationOptions, client: config = {} } = options ?? {}
  const mutationKey = mutationOptions?.mutationKey ?? postOrdersMutationKey()

  return useMutation<PostOrdersMutationResponse, ResponseErrorConfig<Error>, { data: PostOrdersMutationRequest }, TContext>({
    mutationFn: async ({ data }) => {
      return postOrders(data, config)
    },
    mutationKey,
    ...mutationOptions,
  })
}
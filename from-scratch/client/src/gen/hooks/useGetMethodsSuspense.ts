import client from 'src/api/client'
import type { GetMethodsQueryResponse } from '../types/GetMethods.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getMethodsSuspenseQueryKey = () => [{ url: '/methods' }] as const

export type GetMethodsSuspenseQueryKey = ReturnType<typeof getMethodsSuspenseQueryKey>

/**
 * @description Get a list of examination methods
 * {@link /methods}
 */
export async function getMethodsSuspense(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMethodsQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/methods`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getMethodsSuspenseQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMethodsSuspenseQueryKey()
  return queryOptions<GetMethodsQueryResponse, ResponseErrorConfig<Error>, GetMethodsQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMethodsSuspense(config)
    },
  })
}

/**
 * @description Get a list of examination methods
 * {@link /methods}
 */
export function useGetMethodsSuspense<
  TData = GetMethodsQueryResponse,
  TQueryData = GetMethodsQueryResponse,
  TQueryKey extends QueryKey = GetMethodsSuspenseQueryKey,
>(
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetMethodsQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMethodsSuspenseQueryKey()

  const query = useSuspenseQuery({
    ...(getMethodsSuspenseQueryOptions(config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
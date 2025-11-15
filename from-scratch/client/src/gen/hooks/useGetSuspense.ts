import client from 'src/api/client'
import type { GetQueryResponse } from '../types/Get.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getSuspenseQueryKey = () => [{ url: '/' }] as const

export type GetSuspenseQueryKey = ReturnType<typeof getSuspenseQueryKey>

/**
 * @description Get this API's version and other meta information
 * {@link /}
 */
export async function getSuspense(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getSuspenseQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getSuspenseQueryKey()
  return queryOptions<GetQueryResponse, ResponseErrorConfig<Error>, GetQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getSuspense(config)
    },
  })
}

/**
 * @description Get this API's version and other meta information
 * {@link /}
 */
export function useGetSuspense<TData = GetQueryResponse, TQueryData = GetQueryResponse, TQueryKey extends QueryKey = GetSuspenseQueryKey>(
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getSuspenseQueryKey()

  const query = useSuspenseQuery({
    ...(getSuspenseQueryOptions(config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
import client from 'src/api/client'
import type { GetQueryResponse } from '../types/Get.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getQueryKey = () => [{ url: '/' }] as const

export type GetQueryKey = ReturnType<typeof getQueryKey>

/**
 * @description Get this API's version and other meta information
 * {@link /}
 */
export async function get(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getQueryKey()
  return queryOptions<GetQueryResponse, ResponseErrorConfig<Error>, GetQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return get(config)
    },
  })
}

/**
 * @description Get this API's version and other meta information
 * {@link /}
 */
export function useGet<TData = GetQueryResponse, TQueryData = GetQueryResponse, TQueryKey extends QueryKey = GetQueryKey>(
  options: {
    query?: Partial<QueryObserverOptions<GetQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getQueryKey()

  const query = useQuery({
    ...(getQueryOptions(config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
import client from 'src/api/client'
import type { GetMetaInfoQueryResponse } from '../types/GetMetaInfo.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getMetaInfoQueryKey = () => [{ url: '/meta/info' }] as const

export type GetMetaInfoQueryKey = ReturnType<typeof getMetaInfoQueryKey>

/**
 * @description Get this API's version and other meta information
 * {@link /meta/info}
 */
export async function getMetaInfo(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/meta/info`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getMetaInfoQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMetaInfoQueryKey()
  return queryOptions<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, GetMetaInfoQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMetaInfo(config)
    },
  })
}

/**
 * @description Get this API's version and other meta information
 * {@link /meta/info}
 */
export function useGetMetaInfo<TData = GetMetaInfoQueryResponse, TQueryData = GetMetaInfoQueryResponse, TQueryKey extends QueryKey = GetMetaInfoQueryKey>(
  options: {
    query?: Partial<QueryObserverOptions<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMetaInfoQueryKey()

  const query = useQuery({
    ...(getMetaInfoQueryOptions(config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
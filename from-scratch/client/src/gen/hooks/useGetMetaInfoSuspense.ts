import client from 'src/api/client'
import type { GetMetaInfoQueryResponse } from '../types/GetMetaInfo.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getMetaInfoSuspenseQueryKey = () => [{ url: '/meta/info' }] as const

export type GetMetaInfoSuspenseQueryKey = ReturnType<typeof getMetaInfoSuspenseQueryKey>

/**
 * @description Get this API's version and other meta information
 * {@link /meta/info}
 */
export async function getMetaInfoSuspense(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/meta/info`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getMetaInfoSuspenseQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMetaInfoSuspenseQueryKey()
  return queryOptions<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, GetMetaInfoQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMetaInfoSuspense(config)
    },
  })
}

/**
 * @description Get this API's version and other meta information
 * {@link /meta/info}
 */
export function useGetMetaInfoSuspense<
  TData = GetMetaInfoQueryResponse,
  TQueryData = GetMetaInfoQueryResponse,
  TQueryKey extends QueryKey = GetMetaInfoSuspenseQueryKey,
>(
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetMetaInfoQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMetaInfoSuspenseQueryKey()

  const query = useSuspenseQuery({
    ...(getMetaInfoSuspenseQueryOptions(config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
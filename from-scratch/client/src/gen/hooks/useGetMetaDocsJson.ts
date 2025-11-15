import client from 'src/api/client'
import type { GetMetaDocsJsonQueryResponse } from '../types/GetMetaDocsJson.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getMetaDocsJsonQueryKey = () => [{ url: '/meta/docs/json' }] as const

export type GetMetaDocsJsonQueryKey = ReturnType<typeof getMetaDocsJsonQueryKey>

/**
 * @description Get this API's OpenAPI specification in JSON format
 * {@link /meta/docs/json}
 */
export async function getMetaDocsJson(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/meta/docs/json`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getMetaDocsJsonQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMetaDocsJsonQueryKey()
  return queryOptions<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, GetMetaDocsJsonQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMetaDocsJson(config)
    },
  })
}

/**
 * @description Get this API's OpenAPI specification in JSON format
 * {@link /meta/docs/json}
 */
export function useGetMetaDocsJson<
  TData = GetMetaDocsJsonQueryResponse,
  TQueryData = GetMetaDocsJsonQueryResponse,
  TQueryKey extends QueryKey = GetMetaDocsJsonQueryKey,
>(
  options: {
    query?: Partial<QueryObserverOptions<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMetaDocsJsonQueryKey()

  const query = useQuery({
    ...(getMetaDocsJsonQueryOptions(config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
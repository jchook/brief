import client from 'src/api/client'
import type { GetMetaDocsJsonQueryResponse } from '../types/GetMetaDocsJson.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getMetaDocsJsonSuspenseQueryKey = () => [{ url: '/meta/docs/json' }] as const

export type GetMetaDocsJsonSuspenseQueryKey = ReturnType<typeof getMetaDocsJsonSuspenseQueryKey>

/**
 * @description Get this API's OpenAPI specification in JSON format
 * {@link /meta/docs/json}
 */
export async function getMetaDocsJsonSuspense(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/meta/docs/json`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getMetaDocsJsonSuspenseQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMetaDocsJsonSuspenseQueryKey()
  return queryOptions<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, GetMetaDocsJsonQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMetaDocsJsonSuspense(config)
    },
  })
}

/**
 * @description Get this API's OpenAPI specification in JSON format
 * {@link /meta/docs/json}
 */
export function useGetMetaDocsJsonSuspense<
  TData = GetMetaDocsJsonQueryResponse,
  TQueryData = GetMetaDocsJsonQueryResponse,
  TQueryKey extends QueryKey = GetMetaDocsJsonSuspenseQueryKey,
>(
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetMetaDocsJsonQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMetaDocsJsonSuspenseQueryKey()

  const query = useSuspenseQuery({
    ...(getMetaDocsJsonSuspenseQueryOptions(config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
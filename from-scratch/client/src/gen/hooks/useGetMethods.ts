import client from 'src/api/client'
import type { GetMethodsQueryResponse } from '../types/GetMethods.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getMethodsQueryKey = () => [{ url: '/methods' }] as const

export type GetMethodsQueryKey = ReturnType<typeof getMethodsQueryKey>

/**
 * @description Get a list of examination methods
 * {@link /methods}
 */
export async function getMethods(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetMethodsQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/methods`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getMethodsQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getMethodsQueryKey()
  return queryOptions<GetMethodsQueryResponse, ResponseErrorConfig<Error>, GetMethodsQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getMethods(config)
    },
  })
}

/**
 * @description Get a list of examination methods
 * {@link /methods}
 */
export function useGetMethods<TData = GetMethodsQueryResponse, TQueryData = GetMethodsQueryResponse, TQueryKey extends QueryKey = GetMethodsQueryKey>(
  options: {
    query?: Partial<QueryObserverOptions<GetMethodsQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getMethodsQueryKey()

  const query = useQuery({
    ...(getMethodsQueryOptions(config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
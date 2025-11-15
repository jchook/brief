import client from 'src/api/client'
import type { GetOrdersQueryResponse } from '../types/GetOrders.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getOrdersQueryKey = () => [{ url: '/orders' }] as const

export type GetOrdersQueryKey = ReturnType<typeof getOrdersQueryKey>

/**
 * @description Get a list of recent orders
 * {@link /orders}
 */
export async function getOrders(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/orders`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getOrdersQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getOrdersQueryKey()
  return queryOptions<GetOrdersQueryResponse, ResponseErrorConfig<Error>, GetOrdersQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrders(config)
    },
  })
}

/**
 * @description Get a list of recent orders
 * {@link /orders}
 */
export function useGetOrders<TData = GetOrdersQueryResponse, TQueryData = GetOrdersQueryResponse, TQueryKey extends QueryKey = GetOrdersQueryKey>(
  options: {
    query?: Partial<QueryObserverOptions<GetOrdersQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersQueryKey()

  const query = useQuery({
    ...(getOrdersQueryOptions(config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
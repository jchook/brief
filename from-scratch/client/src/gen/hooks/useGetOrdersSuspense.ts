import client from 'src/api/client'
import type { GetOrdersQueryResponse } from '../types/GetOrders.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getOrdersSuspenseQueryKey = () => [{ url: '/orders' }] as const

export type GetOrdersSuspenseQueryKey = ReturnType<typeof getOrdersSuspenseQueryKey>

/**
 * @description Get a list of recent orders
 * {@link /orders}
 */
export async function getOrdersSuspense(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersQueryResponse, ResponseErrorConfig<Error>, unknown>({ method: 'GET', url: `/orders`, baseURL: '/v1', ...requestConfig })
  return res.data
}

export function getOrdersSuspenseQueryOptions(config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getOrdersSuspenseQueryKey()
  return queryOptions<GetOrdersQueryResponse, ResponseErrorConfig<Error>, GetOrdersQueryResponse, typeof queryKey>({
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrdersSuspense(config)
    },
  })
}

/**
 * @description Get a list of recent orders
 * {@link /orders}
 */
export function useGetOrdersSuspense<
  TData = GetOrdersQueryResponse,
  TQueryData = GetOrdersQueryResponse,
  TQueryKey extends QueryKey = GetOrdersSuspenseQueryKey,
>(
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetOrdersQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersSuspenseQueryKey()

  const query = useSuspenseQuery({
    ...(getOrdersSuspenseQueryOptions(config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
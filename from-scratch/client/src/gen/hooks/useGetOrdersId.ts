import client from 'src/api/client'
import type { GetOrdersIdQueryResponse, GetOrdersIdPathParams } from '../types/GetOrdersId.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getOrdersIdQueryKey = (id: GetOrdersIdPathParams['id']) => [{ url: '/orders/:id', params: { id: id } }] as const

export type GetOrdersIdQueryKey = ReturnType<typeof getOrdersIdQueryKey>

/**
 * @description Get an order by ID
 * {@link /orders/:id}
 */
export async function getOrdersId(id: GetOrdersIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/orders/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getOrdersIdQueryOptions(id: GetOrdersIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getOrdersIdQueryKey(id)
  return queryOptions<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, GetOrdersIdQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrdersId(id, config)
    },
  })
}

/**
 * @description Get an order by ID
 * {@link /orders/:id}
 */
export function useGetOrdersId<TData = GetOrdersIdQueryResponse, TQueryData = GetOrdersIdQueryResponse, TQueryKey extends QueryKey = GetOrdersIdQueryKey>(
  id: GetOrdersIdPathParams['id'],
  options: {
    query?: Partial<QueryObserverOptions<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersIdQueryKey(id)

  const query = useQuery({
    ...(getOrdersIdQueryOptions(id, config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
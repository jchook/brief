import client from 'src/api/client'
import type { GetOrdersIdQueryResponse, GetOrdersIdPathParams } from '../types/GetOrdersId.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getOrdersIdSuspenseQueryKey = (id: GetOrdersIdPathParams['id']) => [{ url: '/orders/:id', params: { id: id } }] as const

export type GetOrdersIdSuspenseQueryKey = ReturnType<typeof getOrdersIdSuspenseQueryKey>

/**
 * @description Get an order by ID
 * {@link /orders/:id}
 */
export async function getOrdersIdSuspense(id: GetOrdersIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/orders/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getOrdersIdSuspenseQueryOptions(id: GetOrdersIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getOrdersIdSuspenseQueryKey(id)
  return queryOptions<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, GetOrdersIdQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrdersIdSuspense(id, config)
    },
  })
}

/**
 * @description Get an order by ID
 * {@link /orders/:id}
 */
export function useGetOrdersIdSuspense<
  TData = GetOrdersIdQueryResponse,
  TQueryData = GetOrdersIdQueryResponse,
  TQueryKey extends QueryKey = GetOrdersIdSuspenseQueryKey,
>(
  id: GetOrdersIdPathParams['id'],
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetOrdersIdQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersIdSuspenseQueryKey(id)

  const query = useSuspenseQuery({
    ...(getOrdersIdSuspenseQueryOptions(id, config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
import client from 'src/api/client'
import type { GetOrdersIdExaminationsQueryResponse, GetOrdersIdExaminationsPathParams } from '../types/GetOrdersIdExaminations.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getOrdersIdExaminationsQueryKey = (id: GetOrdersIdExaminationsPathParams['id']) =>
  [{ url: '/orders/:id/examinations', params: { id: id } }] as const

export type GetOrdersIdExaminationsQueryKey = ReturnType<typeof getOrdersIdExaminationsQueryKey>

/**
 * @description Get examinations for an order (useful for polling status)
 * {@link /orders/:id/examinations}
 */
export async function getOrdersIdExaminations(id: GetOrdersIdExaminationsPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/orders/${id}/examinations`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getOrdersIdExaminationsQueryOptions(
  id: GetOrdersIdExaminationsPathParams['id'],
  config: Partial<RequestConfig> & { client?: typeof client } = {},
) {
  const queryKey = getOrdersIdExaminationsQueryKey(id)
  return queryOptions<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, GetOrdersIdExaminationsQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrdersIdExaminations(id, config)
    },
  })
}

/**
 * @description Get examinations for an order (useful for polling status)
 * {@link /orders/:id/examinations}
 */
export function useGetOrdersIdExaminations<
  TData = GetOrdersIdExaminationsQueryResponse,
  TQueryData = GetOrdersIdExaminationsQueryResponse,
  TQueryKey extends QueryKey = GetOrdersIdExaminationsQueryKey,
>(
  id: GetOrdersIdExaminationsPathParams['id'],
  options: {
    query?: Partial<QueryObserverOptions<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersIdExaminationsQueryKey(id)

  const query = useQuery({
    ...(getOrdersIdExaminationsQueryOptions(id, config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
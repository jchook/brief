import client from 'src/api/client'
import type { GetOrdersIdExaminationsQueryResponse, GetOrdersIdExaminationsPathParams } from '../types/GetOrdersIdExaminations.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getOrdersIdExaminationsSuspenseQueryKey = (id: GetOrdersIdExaminationsPathParams['id']) =>
  [{ url: '/orders/:id/examinations', params: { id: id } }] as const

export type GetOrdersIdExaminationsSuspenseQueryKey = ReturnType<typeof getOrdersIdExaminationsSuspenseQueryKey>

/**
 * @description Get examinations for an order (useful for polling status)
 * {@link /orders/:id/examinations}
 */
export async function getOrdersIdExaminationsSuspense(
  id: GetOrdersIdExaminationsPathParams['id'],
  config: Partial<RequestConfig> & { client?: typeof client } = {},
) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, unknown>({
    method: 'GET',
    url: `/orders/${id}/examinations`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getOrdersIdExaminationsSuspenseQueryOptions(
  id: GetOrdersIdExaminationsPathParams['id'],
  config: Partial<RequestConfig> & { client?: typeof client } = {},
) {
  const queryKey = getOrdersIdExaminationsSuspenseQueryKey(id)
  return queryOptions<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, GetOrdersIdExaminationsQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getOrdersIdExaminationsSuspense(id, config)
    },
  })
}

/**
 * @description Get examinations for an order (useful for polling status)
 * {@link /orders/:id/examinations}
 */
export function useGetOrdersIdExaminationsSuspense<
  TData = GetOrdersIdExaminationsQueryResponse,
  TQueryData = GetOrdersIdExaminationsQueryResponse,
  TQueryKey extends QueryKey = GetOrdersIdExaminationsSuspenseQueryKey,
>(
  id: GetOrdersIdExaminationsPathParams['id'],
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetOrdersIdExaminationsQueryResponse, ResponseErrorConfig<Error>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getOrdersIdExaminationsSuspenseQueryKey(id)

  const query = useSuspenseQuery({
    ...(getOrdersIdExaminationsSuspenseQueryOptions(id, config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<Error>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
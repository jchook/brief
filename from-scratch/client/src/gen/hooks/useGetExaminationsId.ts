import client from 'src/api/client'
import type { GetExaminationsIdQueryResponse, GetExaminationsIdPathParams, GetExaminationsId400, GetExaminationsId404 } from '../types/GetExaminationsId.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getExaminationsIdQueryKey = (id: GetExaminationsIdPathParams['id']) => [{ url: '/examinations/:id', params: { id: id } }] as const

export type GetExaminationsIdQueryKey = ReturnType<typeof getExaminationsIdQueryKey>

/**
 * @description Get an examination with artifacts
 * {@link /examinations/:id}
 */
export async function getExaminationsId(id: GetExaminationsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetExaminationsIdQueryResponse, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>, unknown>({
    method: 'GET',
    url: `/examinations/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getExaminationsIdQueryOptions(id: GetExaminationsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getExaminationsIdQueryKey(id)
  return queryOptions<
    GetExaminationsIdQueryResponse,
    ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>,
    GetExaminationsIdQueryResponse,
    typeof queryKey
  >({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getExaminationsId(id, config)
    },
  })
}

/**
 * @description Get an examination with artifacts
 * {@link /examinations/:id}
 */
export function useGetExaminationsId<
  TData = GetExaminationsIdQueryResponse,
  TQueryData = GetExaminationsIdQueryResponse,
  TQueryKey extends QueryKey = GetExaminationsIdQueryKey,
>(
  id: GetExaminationsIdPathParams['id'],
  options: {
    query?: Partial<
      QueryObserverOptions<GetExaminationsIdQueryResponse, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>, TData, TQueryData, TQueryKey>
    >
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getExaminationsIdQueryKey(id)

  const query = useQuery({
    ...(getExaminationsIdQueryOptions(id, config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
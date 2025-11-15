import client from 'src/api/client'
import type { GetExaminationsIdQueryResponse, GetExaminationsIdPathParams, GetExaminationsId400, GetExaminationsId404 } from '../types/GetExaminationsId.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getExaminationsIdSuspenseQueryKey = (id: GetExaminationsIdPathParams['id']) => [{ url: '/examinations/:id', params: { id: id } }] as const

export type GetExaminationsIdSuspenseQueryKey = ReturnType<typeof getExaminationsIdSuspenseQueryKey>

/**
 * @description Get an examination with artifacts
 * {@link /examinations/:id}
 */
export async function getExaminationsIdSuspense(id: GetExaminationsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetExaminationsIdQueryResponse, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>, unknown>({
    method: 'GET',
    url: `/examinations/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getExaminationsIdSuspenseQueryOptions(id: GetExaminationsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getExaminationsIdSuspenseQueryKey(id)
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
      return getExaminationsIdSuspense(id, config)
    },
  })
}

/**
 * @description Get an examination with artifacts
 * {@link /examinations/:id}
 */
export function useGetExaminationsIdSuspense<
  TData = GetExaminationsIdQueryResponse,
  TQueryData = GetExaminationsIdQueryResponse,
  TQueryKey extends QueryKey = GetExaminationsIdSuspenseQueryKey,
>(
  id: GetExaminationsIdPathParams['id'],
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetExaminationsIdQueryResponse, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getExaminationsIdSuspenseQueryKey(id)

  const query = useSuspenseQuery({
    ...(getExaminationsIdSuspenseQueryOptions(id, config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<GetExaminationsId400 | GetExaminationsId404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
import client from 'src/api/client'
import type { GetArtifactsIdQueryResponse, GetArtifactsIdPathParams, GetArtifactsId400, GetArtifactsId404 } from '../types/GetArtifactsId.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getArtifactsIdQueryKey = (id: GetArtifactsIdPathParams['id']) => [{ url: '/artifacts/:id', params: { id: id } }] as const

export type GetArtifactsIdQueryKey = ReturnType<typeof getArtifactsIdQueryKey>

/**
 * @description Get an artifact with its data
 * {@link /artifacts/:id}
 */
export async function getArtifactsId(id: GetArtifactsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, unknown>({
    method: 'GET',
    url: `/artifacts/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getArtifactsIdQueryOptions(id: GetArtifactsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getArtifactsIdQueryKey(id)
  return queryOptions<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, GetArtifactsIdQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getArtifactsId(id, config)
    },
  })
}

/**
 * @description Get an artifact with its data
 * {@link /artifacts/:id}
 */
export function useGetArtifactsId<
  TData = GetArtifactsIdQueryResponse,
  TQueryData = GetArtifactsIdQueryResponse,
  TQueryKey extends QueryKey = GetArtifactsIdQueryKey,
>(
  id: GetArtifactsIdPathParams['id'],
  options: {
    query?: Partial<QueryObserverOptions<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getArtifactsIdQueryKey(id)

  const query = useQuery({
    ...(getArtifactsIdQueryOptions(id, config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
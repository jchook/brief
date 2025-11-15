import client from 'src/api/client'
import type { GetArtifactsIdQueryResponse, GetArtifactsIdPathParams, GetArtifactsId400, GetArtifactsId404 } from '../types/GetArtifactsId.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getArtifactsIdSuspenseQueryKey = (id: GetArtifactsIdPathParams['id']) => [{ url: '/artifacts/:id', params: { id: id } }] as const

export type GetArtifactsIdSuspenseQueryKey = ReturnType<typeof getArtifactsIdSuspenseQueryKey>

/**
 * @description Get an artifact with its data
 * {@link /artifacts/:id}
 */
export async function getArtifactsIdSuspense(id: GetArtifactsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, unknown>({
    method: 'GET',
    url: `/artifacts/${id}`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getArtifactsIdSuspenseQueryOptions(id: GetArtifactsIdPathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getArtifactsIdSuspenseQueryKey(id)
  return queryOptions<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, GetArtifactsIdQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getArtifactsIdSuspense(id, config)
    },
  })
}

/**
 * @description Get an artifact with its data
 * {@link /artifacts/:id}
 */
export function useGetArtifactsIdSuspense<
  TData = GetArtifactsIdQueryResponse,
  TQueryData = GetArtifactsIdQueryResponse,
  TQueryKey extends QueryKey = GetArtifactsIdSuspenseQueryKey,
>(
  id: GetArtifactsIdPathParams['id'],
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetArtifactsIdQueryResponse, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getArtifactsIdSuspenseQueryKey(id)

  const query = useSuspenseQuery({
    ...(getArtifactsIdSuspenseQueryOptions(id, config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<GetArtifactsId400 | GetArtifactsId404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
import client from 'src/api/client'
import type { GetDocumentsIdFileQueryResponse, GetDocumentsIdFilePathParams, GetDocumentsIdFile404 } from '../types/GetDocumentsIdFile.ts'
import type { QueryKey, QueryObserverOptions, UseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useQuery } from '@tanstack/react-query'

export const getDocumentsIdFileQueryKey = (id: GetDocumentsIdFilePathParams['id']) => [{ url: '/documents/:id/file', params: { id: id } }] as const

export type GetDocumentsIdFileQueryKey = ReturnType<typeof getDocumentsIdFileQueryKey>

/**
 * @description Download a document file
 * {@link /documents/:id/file}
 */
export async function getDocumentsIdFile(id: GetDocumentsIdFilePathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, unknown>({
    method: 'GET',
    url: `/documents/${id}/file`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getDocumentsIdFileQueryOptions(id: GetDocumentsIdFilePathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const queryKey = getDocumentsIdFileQueryKey(id)
  return queryOptions<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, GetDocumentsIdFileQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getDocumentsIdFile(id, config)
    },
  })
}

/**
 * @description Download a document file
 * {@link /documents/:id/file}
 */
export function useGetDocumentsIdFile<
  TData = GetDocumentsIdFileQueryResponse,
  TQueryData = GetDocumentsIdFileQueryResponse,
  TQueryKey extends QueryKey = GetDocumentsIdFileQueryKey,
>(
  id: GetDocumentsIdFilePathParams['id'],
  options: {
    query?: Partial<QueryObserverOptions<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, TData, TQueryData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getDocumentsIdFileQueryKey(id)

  const query = useQuery({
    ...(getDocumentsIdFileQueryOptions(id, config) as unknown as QueryObserverOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<QueryObserverOptions, 'queryKey'>),
  }) as UseQueryResult<TData, ResponseErrorConfig<GetDocumentsIdFile404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
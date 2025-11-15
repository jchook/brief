import client from 'src/api/client'
import type { GetDocumentsIdFileQueryResponse, GetDocumentsIdFilePathParams, GetDocumentsIdFile404 } from '../types/GetDocumentsIdFile.ts'
import type { QueryKey, UseSuspenseQueryOptions, UseSuspenseQueryResult } from '@tanstack/react-query'
import type { RequestConfig, ResponseErrorConfig } from 'src/api/client'
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

export const getDocumentsIdFileSuspenseQueryKey = (id: GetDocumentsIdFilePathParams['id']) => [{ url: '/documents/:id/file', params: { id: id } }] as const

export type GetDocumentsIdFileSuspenseQueryKey = ReturnType<typeof getDocumentsIdFileSuspenseQueryKey>

/**
 * @description Download a document file
 * {@link /documents/:id/file}
 */
export async function getDocumentsIdFileSuspense(id: GetDocumentsIdFilePathParams['id'], config: Partial<RequestConfig> & { client?: typeof client } = {}) {
  const { client: request = client, ...requestConfig } = config

  const res = await request<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, unknown>({
    method: 'GET',
    url: `/documents/${id}/file`,
    baseURL: '/v1',
    ...requestConfig,
  })
  return res.data
}

export function getDocumentsIdFileSuspenseQueryOptions(
  id: GetDocumentsIdFilePathParams['id'],
  config: Partial<RequestConfig> & { client?: typeof client } = {},
) {
  const queryKey = getDocumentsIdFileSuspenseQueryKey(id)
  return queryOptions<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, GetDocumentsIdFileQueryResponse, typeof queryKey>({
    enabled: !!id,
    queryKey,
    queryFn: async ({ signal }) => {
      config.signal = signal
      return getDocumentsIdFileSuspense(id, config)
    },
  })
}

/**
 * @description Download a document file
 * {@link /documents/:id/file}
 */
export function useGetDocumentsIdFileSuspense<
  TData = GetDocumentsIdFileQueryResponse,
  TQueryData = GetDocumentsIdFileQueryResponse,
  TQueryKey extends QueryKey = GetDocumentsIdFileSuspenseQueryKey,
>(
  id: GetDocumentsIdFilePathParams['id'],
  options: {
    query?: Partial<UseSuspenseQueryOptions<GetDocumentsIdFileQueryResponse, ResponseErrorConfig<GetDocumentsIdFile404>, TData, TQueryKey>>
    client?: Partial<RequestConfig> & { client?: typeof client }
  } = {},
) {
  const { query: queryOptions, client: config = {} } = options ?? {}
  const queryKey = queryOptions?.queryKey ?? getDocumentsIdFileSuspenseQueryKey(id)

  const query = useSuspenseQuery({
    ...(getDocumentsIdFileSuspenseQueryOptions(id, config) as unknown as UseSuspenseQueryOptions),
    queryKey,
    ...(queryOptions as unknown as Omit<UseSuspenseQueryOptions, 'queryKey'>),
  }) as UseSuspenseQueryResult<TData, ResponseErrorConfig<GetDocumentsIdFile404>> & { queryKey: TQueryKey }

  query.queryKey = queryKey as TQueryKey

  return query
}
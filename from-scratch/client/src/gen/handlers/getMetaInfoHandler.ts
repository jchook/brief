import type { GetMetaInfoQueryResponse } from '../types/GetMetaInfo.ts'
import { http } from 'msw'

export function getMetaInfoHandler(data?: GetMetaInfoQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/meta/info', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
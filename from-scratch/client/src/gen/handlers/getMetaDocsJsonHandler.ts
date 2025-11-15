import type { GetMetaDocsJsonQueryResponse } from '../types/GetMetaDocsJson.ts'
import { http } from 'msw'

export function getMetaDocsJsonHandler(data?: GetMetaDocsJsonQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/meta/docs/json', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
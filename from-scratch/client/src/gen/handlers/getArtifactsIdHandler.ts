import type { GetArtifactsIdQueryResponse } from '../types/GetArtifactsId.ts'
import { http } from 'msw'

export function getArtifactsIdHandler(data?: GetArtifactsIdQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/artifacts/:id', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
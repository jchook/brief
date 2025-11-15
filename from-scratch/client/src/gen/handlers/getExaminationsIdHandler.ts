import type { GetExaminationsIdQueryResponse } from '../types/GetExaminationsId.ts'
import { http } from 'msw'

export function getExaminationsIdHandler(data?: GetExaminationsIdQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/examinations/:id', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
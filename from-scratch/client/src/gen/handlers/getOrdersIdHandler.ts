import type { GetOrdersIdQueryResponse } from '../types/GetOrdersId.ts'
import { http } from 'msw'

export function getOrdersIdHandler(data?: GetOrdersIdQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/orders/:id', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
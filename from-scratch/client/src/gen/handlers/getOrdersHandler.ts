import type { GetOrdersQueryResponse } from '../types/GetOrders.ts'
import { http } from 'msw'

export function getOrdersHandler(data?: GetOrdersQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response)) {
  return http.get('/orders', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
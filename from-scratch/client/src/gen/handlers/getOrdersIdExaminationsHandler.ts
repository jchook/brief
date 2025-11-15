import type { GetOrdersIdExaminationsQueryResponse } from '../types/GetOrdersIdExaminations.ts'
import { http } from 'msw'

export function getOrdersIdExaminationsHandler(
  data?: GetOrdersIdExaminationsQueryResponse | ((info: Parameters<Parameters<typeof http.get>[1]>[0]) => Response),
) {
  return http.get('/orders/:id/examinations', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
import type { PostExaminationsMutationResponse } from '../types/PostExaminations.ts'
import { http } from 'msw'

export function postExaminationsHandler(data?: PostExaminationsMutationResponse | ((info: Parameters<Parameters<typeof http.post>[1]>[0]) => Response)) {
  return http.post('/examinations', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
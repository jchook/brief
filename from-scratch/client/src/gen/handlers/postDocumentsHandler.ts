import type { PostDocumentsMutationResponse } from '../types/PostDocuments.ts'
import { http } from 'msw'

export function postDocumentsHandler(data?: PostDocumentsMutationResponse | ((info: Parameters<Parameters<typeof http.post>[1]>[0]) => Response)) {
  return http.post('/documents', function handler(info) {
    if (typeof data === 'function') return data(info)

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
      },
    })
  })
}
import { resolveDataSource } from './client'
import { reporterApi } from './session'
import { mockMode } from '../config'
import { mock } from '../mocks/backend'
import type { SemaShareManifest, SemaShareResponse } from '../types'

/**
 * API-07: the ONLY way SEMA content may reach the server.
 *
 * INTEGRATION POINT for Person 1's SEMA component (not yet received). The SEMA UI
 * must first show a preview and obtain explicit C-7 confirmation, then call this
 * with the manifest and one File per `kind: 'file'` item, keyed by clientItemId.
 * A reporter session must exist (trackingLogin) before calling.
 *
 * Multipart layout (Document 1, API-07): part `manifest` (JSON) plus one part
 * per file item named `file:<clientItemId>`.
 */
export function shareSemaItems(
  manifest: SemaShareManifest,
  files: Record<string, Blob>,
): Promise<SemaShareResponse> {
  return resolveDataSource(mockMode ? 'mock' : 'api', {
    mock: () => mock.semaShare(manifest),
    api: () => {
      const form = new FormData()
      form.append('manifest', new Blob([JSON.stringify(manifest)], { type: 'application/json' }))
      for (const item of manifest.items) {
        if (item.kind === 'file') {
          const blob = files[item.clientItemId]
          if (blob) form.append(`file:${item.clientItemId}`, blob)
        }
      }
      return reporterApi.post<SemaShareResponse>('/tracking/sema-shares', { form })
    },
  })
}

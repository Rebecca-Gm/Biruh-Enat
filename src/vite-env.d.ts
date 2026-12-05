/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'api' talks to the real backend; anything else (default) uses in-browser mock data. */
  readonly VITE_API_MODE?: string
  /** Base URL of the backend API. Defaults to /api/v1 (proxied by the Vite dev server). */
  readonly VITE_API_BASE?: string
  /** Dev-server proxy target for /api. Used by vite.config.ts only. */
  readonly VITE_DEV_PROXY_TARGET?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

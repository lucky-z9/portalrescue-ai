/**
 * Resolve the backend API base URL cleanly across Vite dev proxy, Vite preview,
 * custom VITE_API_BASE_URL builds, and Node test environments.
 */
export function resolveApiBaseUrl(): string {
  const configured = (
    import.meta.env?.VITE_API_BASE_URL as string | undefined
  )?.replace(/\/+$/, '');
  if (configured) {
    return configured;
  }

  // During `vite dev` in a real browser, use same-origin relative URLs (`/api/...`)
  // so Vite's dev proxy forwards traffic cleanly to http://127.0.0.1:8000 without CORS issues.
  if (import.meta.env?.DEV && typeof window !== 'undefined') {
    return '';
  }

  // Fallback directly to IPv4 loopback matching Uvicorn's standard 127.0.0.1:8000 bind address.
  return 'http://127.0.0.1:8000';
}

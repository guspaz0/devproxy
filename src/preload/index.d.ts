import type { proxyApi } from './preload'

// eslint-disable-next-line prettier/prettier
declare global {
  interface Window {
    proxyApi: typeof proxyApi;
  }
}

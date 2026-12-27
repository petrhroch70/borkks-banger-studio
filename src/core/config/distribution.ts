/**
 * Centralized bidirectional distribution URLs connecting the Cloudflare Web PWA
 * and the installable Tauri v2 Windows Desktop (.exe / .msi) release.
 */
export const WEB_APP_URL: string =
  (import.meta.env.VITE_WEB_APP_URL as string | undefined)?.trim() ||
  'https://borkks-banger-studio.pages.dev';

export const WINDOWS_EXE_DOWNLOAD_URL: string =
  (import.meta.env.VITE_WINDOWS_DOWNLOAD_URL as string | undefined)?.trim() ||
  'https://github.com/petrhroch70/borkks-banger-studio/releases/latest';

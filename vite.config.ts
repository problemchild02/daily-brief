import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

declare const process: { env: Record<string, string | undefined>; cwd(): string } // no @types/node in this project

// Keystone Central reporter (src/lib/central.ts): settings come from the build environment (or a .env file); empty = the reporter does nothing.
// The version it reports is the git commit this build was made from (GITHUB_SHA).
function buildSha(): string {
  return process.env.GITHUB_SHA || '' // set by GitHub Actions; empty in a local build
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  return {
    define: {
      __KC_URL__: JSON.stringify(env.KEYSTONE_CENTRAL_URL || ''),
      __KC_KEY__: JSON.stringify(env.KEYSTONE_REPORT_KEY || ''),
      __KC_VERSION__: JSON.stringify(buildSha()),
    },
    plugins: [
      react(),
      tailwindcss(),
    ],
    base: '/daily-brief/',
    build: {
      outDir: 'dist',
    },
  }
})

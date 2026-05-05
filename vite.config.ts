import { defineConfig } from 'vite'
import path from 'node:path'
import electron from 'vite-plugin-electron/simple'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            rollupOptions: {
              external: [
                'ssh2', 
                'cpu-features', 
                'ssh2-sftp-client', 
                'archiver',
                'node-machine-id',
                'node:path',
                'node:fs',
                'node:child_process',
                'node:util',
                'node:net',
                'node:url'
              ],
            },
          },
        },
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts'),
      },
    }),
  ],
})

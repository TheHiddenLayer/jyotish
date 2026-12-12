import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: { '@engine': resolve('src/engine'), '@shared': resolve('src/shared') } },
    build: {
      rolldownOptions: {
        // Plan E18: the engine runs off the main thread. Besides the main process (out/main/index.js, package.json
        // "main"), the main build emits the engine host, a utility process forked by src/main/engineHost.ts
        // (out/main/engine-host/index.js, protocol HOST_ENTRY), and host B's engine thread (out/main/engine-host/
        // engine-thread.js, protocol ENGINE_THREAD_ENTRY). Modules they share go to out/main/chunks/, with host A's
        // engine (a dynamic import of src/engine-host/inlineExecutor.ts).
        input: {
          index: resolve('src/main/index.ts'),
          'engine-host/index': resolve('src/engine-host/index.ts'),
          'engine-host/engine-thread': resolve('src/engine-host/engine-thread.ts'),
        },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias: { '@shared': resolve('src/shared') } },
  },
  renderer: {
    resolve: { alias: { '@shared': resolve('src/shared'), '@renderer': resolve('src/renderer/src') } },
    plugins: [react()],
  },
})

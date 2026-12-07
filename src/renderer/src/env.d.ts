/** Side-effect stylesheet imports (bundled by Vite; @fontsource packages ship plain CSS). */
declare module '*.css'

/** The subset of Vite's `import.meta.env` used here (tsconfig.web.json loads no `vite/client` types). */
interface ImportMetaEnv {
  /** True under `electron-vite dev`; statically replaced with `false` in production builds. */
  readonly DEV: boolean
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

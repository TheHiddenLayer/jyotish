/**
 * Renderer entry. Fonts are bundled offline (styles/base.css @font-face, assets/fonts); no remote resources (CSP).
 * The theme is applied synchronously from the window's `?theme=` query before React renders anything (theme.ts); any
 * frame painted before this module runs shows the window's background, which main sets from the saved theme.
 */
import './styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { bootTheme } from './theme'

bootTheme()

const root = document.getElementById('root')
if (!root) throw new Error('#root element missing')

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary label="application">
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

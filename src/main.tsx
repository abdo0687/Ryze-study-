import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './pwa'
import { pickLang, setLang } from './i18n/i18n'
import { applyReading, loadReading, READING_KEY } from './reading/reading'

const saved = (() => {
  try {
    return localStorage.getItem('crunchless:lang')
  } catch {
    return null
  }
})()
setLang(pickLang(saved, navigator.languages ?? [navigator.language]))
document.documentElement.lang = pickLang(saved, navigator.languages ?? [navigator.language])

// Apply text size and spacing before the first paint, so the page doesn't jump.
applyReading(
  loadReading(
    (() => {
      try {
        return localStorage.getItem(READING_KEY)
      } catch {
        return null
      }
    })(),
  ),
  document.documentElement,
)

registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './index.css'
import App from './App.tsx'
import { registerServiceWorker } from './pwa'
import { pickLang, setLang } from './i18n/i18n'

const saved = (() => {
  try {
    return localStorage.getItem('crunchless:lang')
  } catch {
    return null
  }
})()
setLang(pickLang(saved, navigator.languages ?? [navigator.language]))
document.documentElement.lang = pickLang(saved, navigator.languages ?? [navigator.language])

registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

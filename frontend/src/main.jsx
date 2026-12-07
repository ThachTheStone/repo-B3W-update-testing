import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/genesis-ui.css'
import './styles/trello-ui.css'
import App from './App.jsx'

// After a redeploy, an open tab asks for old lazy chunks that no longer exist: reload to pick up the new build.
// Guarded so a genuinely broken chunk cannot cause a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  const key = 'vite-preload-reload-at'
  const last = Number(sessionStorage.getItem(key) || 0)
  if (Date.now() - last > 10000) {
    sessionStorage.setItem(key, String(Date.now()))
    window.location.reload()
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

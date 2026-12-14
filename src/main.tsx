import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
)

const boot = document.getElementById('boot')
if (boot) {
  window.setTimeout(() => {
    boot.classList.add('gone')
    window.setTimeout(() => boot.remove(), 450)
  }, 180)
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { openPersonal } from 'personal-entry'
import App from './App'

const root = document.getElementById('root')!

void openPersonal(root).then((replaced) => {
  if (replaced) return
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
})

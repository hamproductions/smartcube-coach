import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { openPersonal } from './personal/sync'
import App from './App'

const root = document.getElementById('root')!

void openPersonal().then((isLeaving) => {
  if (isLeaving) return
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
})

import { lazy, StrictMode, Suspense } from 'react'
import { getBrandIcon } from './components/brandData'
import { localDesignPreview } from './lib/supabase'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (icon) icon.href = getBrandIcon()

const BrandLab = lazy(() => import('./components/BrandLab'))
const compareMarks = localDesignPreview && window.location.pathname === '/logos'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      {compareMarks ? <Suspense fallback={null}><BrandLab /></Suspense> : <App />}
    </BrowserRouter>
  </StrictMode>,
)

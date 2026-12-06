import { configureQuestionTaxonomy } from './lib/questionBank'
import { installGlobalErrorHandlers } from './lib/errorReporter'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

installGlobalErrorHandlers()

const TAXONOMY_CACHE_KEY = 'bionova_q_taxonomy_v1'

// Gracefully upgrade legacy hash URLs (e.g. /#/services, /#/courses/123) to clean browser paths.
if (location.hash.startsWith('#/')) {
  const upgraded = location.hash.slice(1)
  if (upgraded.startsWith('/') && !upgraded.startsWith('//')) {
    history.replaceState(null, '', upgraded)
  }
}

// Hydrate cached taxonomy synchronously so first paint is never blocked on network I/O.
try {
  const cached = localStorage.getItem(TAXONOMY_CACHE_KEY)
  if (cached) configureQuestionTaxonomy(JSON.parse(cached))
} catch {
  // Ignore unavailable or malformed localStorage cache
}

createRoot(document.getElementById('root')!).render(<App />)

// Refresh taxonomy in the background without blocking initial render.
void fetch('/api/question-taxonomy', { signal: AbortSignal.timeout(5000) })
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (!data) return
    configureQuestionTaxonomy(data, true)
    window.dispatchEvent(new Event('question-taxonomy'))
    try {
      localStorage.setItem(TAXONOMY_CACHE_KEY, JSON.stringify(data))
    } catch {
      // Ignore storage quota errors
    }
  })
  .catch(() => {})

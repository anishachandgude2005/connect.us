import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import './App.css'
// Shared by most pages; loaded up front so ui.css below still comes later in the cascade
// even though the pages themselves are now lazy chunks.
import './styles/Auth.css'
import './styles/Modules.css'
import { setUnauthorizedHandler } from './api'
import { queryClient } from './queryClient'
import { router } from './router'
import { endSession } from './services/session'
// Last, so the shared UI states override the page stylesheets the router pulls in.
import './styles/ui.css'

setUnauthorizedHandler(endSession)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)

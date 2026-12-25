import { config } from 'zod'

// Configure before importing client schemas. Even a caught eval probe triggers CSP reports.
if (!import.meta.env.SSR) config({ jitless: true })

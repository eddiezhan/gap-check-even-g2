import { defineConfig } from 'vite'
import { serveQuote } from './server.mjs'

export default defineConfig({
  plugins: [{
    name: 'public-exchange-quotes',
    configureServer(server) {
      server.middlewares.use(serveQuote)
    }
  }]
})

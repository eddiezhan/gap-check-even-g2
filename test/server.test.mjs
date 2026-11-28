import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { serveQuote } from '../server.mjs'

test('only fixed asset quote requests enter the public market data path', async () => {
  const app = createServer((req, res) => serveQuote(req, res, () => res.writeHead(404).end()))
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const base = 'http://127.0.0.1:' + app.address().port
  try {
    const path = '/api/quote?asset='
    const unsupported = await fetch(base + path + 'UNKNOWN')
    const write = await fetch(base + path + 'BTC', { method: 'POST' })
    const privatePath = await fetch(base + '/.env')
    assert.deepEqual([unsupported.status, write.status, privatePath.status], [400, 400, 404])
  } finally {
    await new Promise((done, fail) => app.close((error) => error ? fail(error) : done()))
  }
})

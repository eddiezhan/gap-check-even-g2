import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { assets, readBinance, readBybit } from './src/quotes.mjs'

const assetSet = new Set(assets)
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const root = resolve(import.meta.dirname, 'dist')
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }

async function book(url, parse, asset) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3800), cache: 'no-store' })
    if (res.ok) return parse(await res.json(), asset, Date.now())
  } catch {
    // 某一家超时或失败时，另一家仍可显示，客户端会暂停比较。
  }
  return null
}

export async function serveQuote(req, res, next) {
  let url
  try {
    url = new URL(req.url ?? '/', 'http://localhost')
  } catch {
    res.writeHead(400).end()
    return
  }
  if (url.pathname !== '/api/quote') return next()
  const asset = url.searchParams.get('asset')
  if (req.method !== 'GET' || !assetSet.has(asset)) {
    res.writeHead(400, headers).end()
    return
  }
  const [binance, bybit] = await Promise.all([
    book('https://data-api.binance.vision/api/v3/ticker/bookTicker?symbol=' + asset + 'USDT', readBinance, asset),
    book('https://api.bybit.com/v5/market/tickers?category=spot&symbol=' + asset + 'USDT', readBybit, asset)
  ])
  res.writeHead(200, { ...headers, 'content-type': 'application/json' })
    .end(JSON.stringify({ asset, binance, bybit }))
}

async function serveStatic(req, res) {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname
    const name = resolve(root, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)))
    const type = mime[extname(name)]
    if (!name.startsWith(root + sep) || !type || req.method !== 'GET') {
      res.writeHead(404, headers).end()
      return
    }
    const body = await readFile(name)
    res.writeHead(200, { ...headers, 'content-type': type }).end(body)
  } catch {
    res.writeHead(404, headers).end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 5198)
  createServer((req, res) => serveQuote(req, res, () => serveStatic(req, res)))
    .listen(port, '127.0.0.1', () => console.log('Gap Check at http://127.0.0.1:' + port))
}

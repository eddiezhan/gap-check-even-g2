import assert from 'node:assert/strict'
import test from 'node:test'
import { readBinance, readBybit, quoteView } from '../src/quotes.mjs'

const now = 1_800_000_000_000
const binance = (overrides = {}) => ({ symbol: 'BTCUSDT', bidPrice: '99', askPrice: '101', ...overrides })
const bybit = (overrides = {}) => ({
  retCode: 0, time: now, result: { category: 'spot', list: [{ symbol: 'BTCUSDT', bid1Price: '100', ask1Price: '102' }] }, ...overrides
})

test('compares verified books on the same spot pair in basis points', () => {
  const first = readBinance(binance(), 'BTC', now)
  const second = readBybit(bybit(), 'BTC', now)
  assert.equal(first.mid, 100)
  assert.equal(second.mid, 101)
  const view = quoteView('BTC', first, second, now)
  assert.equal(view.state, 'current')
  assert.equal(view.deltaBps, 100)
})

test('discard crossed, wrong-pair, future, and unparseable quotes', () => {
  assert.equal(readBinance(binance({ askPrice: '98' }), 'BTC', now), null)
  assert.equal(readBinance(binance({ bidPrice: '99x' }), 'BTC', now), null)
  assert.equal(readBinance(binance({ symbol: 'ETHUSDT' }), 'BTC', now), null)
  assert.equal(readBybit(bybit({ time: now + 6000 }), 'BTC', now), null)
  assert.equal(readBybit({ retCode: 10006, result: {} }, 'BTC', now), null)
})

test('suspends comparison when a venue is missing or stale', () => {
  const first = readBinance(binance(), 'BTC', now)
  const second = readBybit(bybit({ time: now - 13000 }), 'BTC', now)
  assert.equal(quoteView('BTC', first, null, now).state, 'partial')
  assert.equal(quoteView('BTC', first, second, now).state, 'stale')
  assert.equal(quoteView('BTC', first, second, now).deltaBps, null)
  assert.equal(quoteView('BTC', null, null, now).state, 'unavailable')
})

export const assets = Object.freeze(['BTC', 'ETH', 'SOL'])
const maxAgeMs = 10000

function readPrice(raw) {
  if (typeof raw !== 'string' || !/^\d+(?:\.\d+)?$/.test(raw)) return null
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : null
}

function makeQuote(bidRaw, askRaw, timestamp) {
  const bid = readPrice(bidRaw)
  const ask = readPrice(askRaw)
  if (bid === null || ask === null || bid > ask) return null
  return { bid, ask, mid: bid + (ask - bid) / 2, timestamp }
}

export function readBinance(payload, asset, receivedAt) {
  if (payload?.symbol !== asset + 'USDT') return null
  // Binance 的公开最优报价无交易所时间戳，以客户端收到响应的时间标记。
  return makeQuote(payload.bidPrice, payload.askPrice, receivedAt)
}

export function readBybit(payload, asset, receivedAt) {
  const row = payload?.result?.list?.[0]
  if (payload?.retCode !== 0 || payload.result?.category !== 'spot' || row?.symbol !== asset + 'USDT') return null
  const timestamp = Number(payload.time)
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0 || timestamp > receivedAt + 5000) return null
  return makeQuote(row.bid1Price, row.ask1Price, timestamp)
}

export function quoteView(asset, binance, bybit, now) {
  const latest = [binance, bybit].filter(Boolean)
  const live = latest.every((q) => now - q.timestamp <= maxAgeMs)
  // 缺失报价或失衡时暂停显示价差，保留来源和年龄供核对。
  const state = latest.length === 0 ? 'unavailable' :
    !live ? 'stale' : latest.length === 1 ? 'partial' : 'current'
  const deltaBps = state === 'current' ? ((bybit.mid - binance.mid) * 10000) / binance.mid : null
  return { asset, state, deltaBps, binance, bybit }
}

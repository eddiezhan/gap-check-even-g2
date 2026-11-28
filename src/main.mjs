import {
  CreateStartUpPageContainer, OsEventTypeList, StartUpPageCreateResult,
  TextContainerProperty, TextContainerUpgrade, waitForEvenAppBridge
} from '@evenrealities/even_hub_sdk'
import { assets, quoteView } from './quotes.mjs'
import './style.css'

const el = (id) => document.getElementById(id)
const prices = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 })
const age = (quote) => Math.max(0, Math.floor((Date.now() - quote.timestamp) / 1000))
const labels = {
  partial: 'One venue unavailable',
  stale: 'Comparison paused: stale quote',
  unavailable: 'Waiting for quotes'
}

let active = 0
let books = { binance: null, bybit: null }
let pending
let bridge
let previousFrame = new Map()
const rows = [
  { containerID: 1, containerName: 'pair', xPosition: 24, yPosition: 16, width: 526, height: 38, textColor: 4 },
  { containerID: 2, containerName: 'gap', xPosition: 24, yPosition: 66, width: 526, height: 44, textColor: 4 },
  { containerID: 3, containerName: 'binance', xPosition: 24, yPosition: 127, width: 526, height: 38, textColor: 4 },
  { containerID: 4, containerName: 'bybit', xPosition: 24, yPosition: 171, width: 526, height: 38, textColor: 4 },
  { containerID: 5, containerName: 'controls', xPosition: 24, yPosition: 231, width: 526, height: 40, textColor: 3, isEventCapture: 1 }
]

function model() {
  const view = quoteView(assets[active], books.binance, books.bybit, Date.now())
  const gap = view.deltaBps
  const headline = gap === null ? labels[view.state] :
    'Bybit ' + (gap >= 0 ? '+' : '') + gap.toFixed(2) + ' bps vs Binance'
  const single = (name, quote) => !quote ? name + '    No quote' :
    name + '    ' + prices.format(quote.mid) + '    ' + age(quote) + 's'
  return { ...view, headline, frame: [
    view.asset + ' / USDT    SPOT',
    headline,
    single('Binance', view.binance),
    single('Bybit', view.bybit),
    'Swipe: pair      Tap: refresh'
  ] }
}

async function redrawGlasses(frame) {
  for (const [i, item] of rows.entries()) {
    const content = frame[i]
    if (previousFrame.get(item.containerID) === content) continue
    // 原位更新变动的文字容器，避免高频重建镜片页面。
    const updated = await bridge.textContainerUpgrade(new TextContainerUpgrade({
      containerID: item.containerID, containerName: item.containerName,
      contentOffset: 0, contentLength: new TextEncoder().encode(content).length, content
    }))
    if (updated) previousFrame.set(item.containerID, content)
  }
}

let glassesBusy = false
function render() {
  const view = model()
  el('pair').textContent = view.asset + ' / USDT'
  if (el('headline').textContent !== view.headline) el('headline').textContent = view.headline
  for (const name of ['binance', 'bybit']) {
    const quote = view[name]
    el(name).textContent = quote ? prices.format(quote.mid) : '—'
    el(name + 'Age').textContent = quote ? age(quote) + ' seconds ago' : 'No quote'
  }
  if (!bridge || glassesBusy) return
  glassesBusy = true
  void redrawGlasses(view.frame).catch((error) => console.warn('Glasses update failed', error))
    .finally(() => { glassesBusy = false })
}

async function refresh() {
  pending?.abort()
  const controller = new AbortController()
  pending = controller
  const asset = assets[active]
  try {
    const response = await fetch('/api/quote?asset=' + asset, { signal: controller.signal, cache: 'no-store' })
    if (!response.ok) throw new Error('Quote response ' + response.status)
    const next = await response.json()
    if (pending !== controller || next.asset !== asset) return
    books = next
  } catch (error) {
    if (controller.signal.aborted) return
    books = { binance: null, bybit: null }
    console.warn('Public quote fetch failed', error)
  }
  render()
}

function select(direction) {
  active = (active + direction + assets.length) % assets.length
  // 切换时清空旧币对，避免慢响应覆盖新标的。
  books = { binance: null, bybit: null }
  render()
  void refresh()
}

el('previous').addEventListener('click', () => select(-1))
el('next').addEventListener('click', () => select(1))
el('refresh').addEventListener('click', refresh)

async function attachGlasses() {
  const host = await waitForEvenAppBridge()
  const frame = model().frame
  const page = new CreateStartUpPageContainer({
    containerTotalNum: rows.length,
    textObject: rows.map((item, i) => new TextContainerProperty({ ...item, content: frame[i] }))
  })
  const result = await host.createStartUpPageContainer(page)
  if (result !== StartUpPageCreateResult.success) throw new Error('G2 startup result ' + result)
  previousFrame = new Map(rows.map((item, i) => [item.containerID, frame[i]]))
  bridge = host
  host.onEvenHubEvent(({ textEvent }) => {
    switch (textEvent?.eventType) {
      case OsEventTypeList.CLICK_EVENT: void refresh(); break
      case OsEventTypeList.SCROLL_BOTTOM_EVENT: select(1); break
      case OsEventTypeList.SCROLL_TOP_EVENT: select(-1); break
    }
  })
  render()
}

render()
void refresh()
setInterval(refresh, 5000)
setInterval(render, 1000)
void attachGlasses().catch((error) => console.warn('Glasses connection unavailable', error))

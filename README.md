# Gap Check for Even G2

Gap Check gives you one glance at the same spot pair on Binance and Bybit. The glasses show each best-bid/ask midpoint, quote age, and the difference in basis points relative to Binance. Swipe up or down to move between BTC, ETH, and SOL against USDT. Tap to refresh. If a quote is older than 10 seconds or a venue fails, the comparison pauses.

Gap Check was built on November 28, 2026 for the Heads Up hackathon's Exchanges & Stocks track. The app uses the official Even Hub SDK and public exchange endpoints. It needs no account, API key, wallet, or microphone. All requests are read-only. Binance's book ticker has no exchange timestamp, so its age shows when the local service received it. Bybit's age uses its response timestamp.

## Run locally

Use Node.js 24. Install the locked dependencies, run the tests, and build:

```sh
npm ci
npm test
npm run build
npm run serve
```

Open `http://127.0.0.1:5198/` as a web preview, or run the official simulator in another terminal:

```sh
npx --no-install evenhub-simulator http://127.0.0.1:5198/
```

The local service serves the built web app and its quote endpoint from one origin. The video runs on the official simulator with live quotes. Actual G2 hardware and a remotely hosted quote service remain untested.

- [Official Even Hub docs](https://hub.evenrealities.com/docs/get-started/quickstart)
- [Binance public market data](https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints)
- [Bybit public spot tickers](https://bybit-exchange.github.io/docs/v5/market/tickers)

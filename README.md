# Schwab Investment Review Kanban

A local, bilingual dashboard for reviewing USD investment activity. It calculates performance from a transaction ledger and an end-date holdings snapshot.

## Run locally

Requires Python 3 and a browser.

```sh
./start.sh
```

Open http://127.0.0.1:8765/. Click the EN or CN button in the page header to switch languages. The browser remembers your selection. You can also use `?lang=en` or `?lang=zh-CN`.

To try the dashboard, copy `schwab-data.example.json` to `schwab-data.json`. Replace that local file with your own data and refresh the page. The example transactions, positions, and valuations are fictional. The server binds to loopback.

## Features

1. **Account performance** includes account value, net deposits, realized annualized returns, weighted capital, and a breakdown of gains and cash income.
2. **Return breakdown** separates realized gains by ticker, historical distributions, and unrealized position returns.
3. **Portfolio analysis** shows valuation scenarios, allocation by portfolio role and ticker, and a rule-based allocation score.
4. **Trade review Kanban** groups cards by open or closed position and positive or negative cumulative contribution. Filter by ticker, sort by contribution, market value, or sales count, and optionally separate SGOV. Select a card to inspect its trade history and FIFO estimates.
5. **Transaction review** summarizes concentration and trading behavior. The ledger supports filtering and CSV export.

## Account data

Store the input as UTF-8 JSON in `schwab-data.json`. Use dates in `YYYY-MM-DD`, numeric JSON values for amounts, and USD throughout. The top-level object contains `asOf` (snapshot date), `transactions` (ledger array), and `holdings` (position array).

| Record | Field | Meaning |
| --- | --- | --- |
| Transaction | `id`, `name`, `ticker` | Unique transaction ID, description, and ticker. Cash uses `CUR:USD`. |
| Transaction | `date`, `tradeDate` | Settlement or posting date, and execution date. Use the posting date for non-trade records. |
| Transaction | `type`, `subtype` | Types are `buy`, `sell`, `transfer`, `cash`, and `fee`. Use `cash/dividend` or `cash/interest` for distributions or interest. |
| Transaction | `quantity`, `amount`, `price`, `fees` | Shares, net cash movement, per-share price, and fee detail. Use zero for non-applicable share or price values. |
| Holding | `ticker`, `name`, `quantity` | Ticker, description, and shares. |
| Holding | `price`, `value`, `cost`, `asOf` | Per-share price, market value, total broker cost basis, and quote date. Use `null` for missing cost basis. |

For `amount`, cash outflows are positive and inflows are negative. Buys, withdrawals, and debits are positive. Sales, deposits, dividends, and interest are negative. Net trade amounts already include fees. For cash, use `CUR:USD`, set price to 1, and set quantity and value to the ending cash balance.

Deduplicate transactions by ID and combine holdings by ticker before loading. Include the complete ledger from a zero-position starting point. The supported portfolio is long-only USD equities and ETFs. Splits, short sales, options, and multiple currencies require additional handling.

## Return calculations

- **Realized trading gain** uses net proceeds minus purchases plus remaining cost basis when the holdings reconcile and broker basis is available. Individual sale estimates use FIFO. Unmatched shares do not produce a FIFO gain.
- **Unrealized gain** is market value minus broker cost basis. **Cumulative contribution** combines realized gains, unrealized gains, and cash income, less related adjustments. Reconciliation differences are flagged on the dashboard.
- **Realized annualized return** divides realized gains and net cash income by Modified Dietz weighted capital, then compounds the period result to a 365-day year. Cash-flow weights are the fraction of the period remaining after each flow. The full account uses external transfers. The invested sleeve treats non-SGOV security buys, sales, distributions, and adjustments as separate flows. This estimate measures realized performance.

## Valuation scenarios

Optionally place `valuation-data.json` next to the dashboard. It contains a `tickers` object keyed by symbol. See `valuation-data.example.json` for a fictional input.

| Field | Meaning |
| --- | --- |
| `asOf` | EPS snapshot date, on or before the holdings quote date. |
| `source` | Data source or export description. |
| `forwardEps` | Positive next-12-month EPS estimate as of the valuation snapshot. |
| `horizonForwardEps` | Optional positive estimate of forward EPS from the 12-month horizon, such as comparable months 13–24 EPS. |
| `history` | Array of `{date, forwardPe}` observations. Use historical point-in-time estimates from a consistent source. The historical scenarios require at least 12 distinct dates with positive multiples. |

The four scenarios use the current forward multiple, historical median, linearly interpolated P90, and historical peak. Scenario price equals the multiple times the corresponding EPS. Current EPS produces a spot revaluation. Horizon EPS produces a 12-month scenario. Each cell displays the scenario price and the percentage change from both the snapshot price and the per-share broker cost. The peak also shows its observation date.

Portfolio summaries weight covered tickers by market value and group results by horizon. Coverage is a share of the full account. Price scenarios exclude distributions, fees, and taxes. Unavailable data is shown as uncovered.

## Portfolio roles and allocation score

The ticker-to-role mapping lives in `dashboard.js` and can be customized. The public mapping is an example.

| Role | Definition |
| --- | --- |
| Liquidity reserves | Cash and short-term Treasury funds used for liquidity. |
| Core index | Broad-market equity index exposure. |
| Defensive equities | Equity positions held for relatively stable demand or cash flows. |
| Growth equities | Individual stocks or funds with growth-oriented exposure. |
| Satellite risk | Leveraged exposure or concentrated high-volatility themes. |
| Unclassified | Tickers requiring a role assignment before a score is shown. |

| Component | Points | Rule |
| --- | ---: | --- |
| Largest direct issuer | 40 | Full points at 20% or less, declining linearly to zero at 40%. |
| Core index plus reserves | 30 | Increases linearly to full points at 40%. |
| Satellite risk | 30 | Full points at 5% or less, declining linearly to zero at 20%. |

GOOG and GOOGL count toward one issuer. The direct issuer check excludes reserves, core index funds, and the configured Nasdaq funds. Scores use example thresholds and do not look through fund holdings or include assets outside the account.

## Privacy

Keep `schwab-data.json`, `valuation-data.json`, exports, and generated analyses local. The repository ignores private JSON and export formats and tracks only the two fictional JSON examples. Before committing, review staged files. Ignore rules do not remove files already tracked by Git.

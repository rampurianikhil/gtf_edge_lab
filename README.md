# GTF Edge Lab

Standalone browser app for testing the GTF demand-zone strategy without touching the existing `stock_advisor` app.

Open `index.html` in a browser. Import a CSV with these columns:

- `date` or `datetime`
- `open`
- `high`
- `low`
- `close`
- `volume`

The app detects demand zones, confirmation candles, conservative trade exits, R multiples, drawdown, expectancy, and risk sizing. It stores the journal in browser local storage.

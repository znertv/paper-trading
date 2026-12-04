# ₱5,000 paper-trading dashboard

Public web app for two pretend ₱5,000 accounts started 2 December 2026:

- **Account 1** — BTC-only, 50-day moving-average filter
- **Account 2** — equal BTC / ETH / SOL / XRP basket, each with its own 50-day filter, rebalanced monthly

Live site: https://znertv.github.io/paper-trading/

This is paper trading only, not financial advice.

## Daily update

A morning routine should run this after the new day has been appended to the trader logs (around 8:15 AM Manila):

```bash
/workspace/paper-trading-app/publish.sh
```

The script rebuilds `data.json` from `/workspace/trader/paper/build_dashboard_data.py` and commits and pushes only when the data changed. It is safe to run unattended and is a no-op when nothing is new.

Do not edit the trader CSV files or `build_dashboard_data.py` from this repo. Those belong to the trader pipeline.

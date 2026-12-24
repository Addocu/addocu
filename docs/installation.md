# Installation

One rule before you install anything: Chrome and Google Sheets have to be logged into the same Google account. If you have two accounts signed into the same Chrome profile, Apps Script almost always breaks with `PERMISSION_DENIED` or a generic storage error. Use a single-account Chrome profile for the Google user that has access to your GA4/GTM/Ads accounts.

## Marketplace

1. Open [Addocu on Google Workspace Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610).
2. Click Install and accept the OAuth prompt.
3. Open any Google Sheet and click `Extensions > Addocu > Configure Addocu`.

## Self-hosted via clasp

Make sure you have Node.js and `clasp` installed and logged in (`clasp login`).

```bash
git clone https://github.com/Addocu/addocu.git
cd addocu
clasp create --type sheets --title Addocu
clasp push
```

Open the new spreadsheet from Drive (or `clasp open --addon`), reload it, and give it a few seconds for `Extensions > Addocu` to show up.

## First audit

1. Open `Extensions > Addocu > Configure Addocu`.
2. Leave the old Google Cloud API key field blank. Nothing reads it.
3. If you want Google Ads, paste your Ads developer token and save.
4. Run `Extensions > Addocu > Tools > Test Connections` to see which APIs reply.
5. Run `Extensions > Addocu > Audit Complete Stack`, or pick just the product you need.

If permissions fail, try `Extensions > Addocu > Troubleshooting > Verify Accounts (IMPORTANT)` or check [troubleshooting.md](troubleshooting.md).

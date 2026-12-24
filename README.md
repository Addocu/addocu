# Addocu

Google Sheets add-on to dump your GA4, GTM, Looker Studio, and other Google marketing configs into tabs so you don't have to click through ten admin panels every time you audit a client account.

<p align="center"><img src="docs/addocu_logo.png" alt="Addocu" width="180"></p>

## Sheets it creates

| Product | Tabs |
|---|---|
| Google Analytics 4 | `GA4_PROPERTIES`, `GA4_DATA_STREAMS`, `GA4_CUSTOM_DIMENSIONS`, `GA4_CUSTOM_METRICS`, `GA4_CHANGE_HISTORY` (30 days) |
| Google Tag Manager | `GTM_TAGS`, `GTM_TRIGGERS`, `GTM_VARIABLES` (flags unused variables) |
| Looker Studio | `LOOKER_STUDIO` (reports and data sources) |
| Search Console | `GSC_SITES`, `GSC_SITEMAPS` |
| YouTube | `YOUTUBE_CHANNELS`, `YOUTUBE_PLAYLISTS` |
| Google Ads | `GOOGLE_ADS_CAMPAIGNS`, `GOOGLE_ADS_CONVERSIONS`, `GOOGLE_ADS_AUDIENCES` |
| Business Profile | `GBP_ACCOUNTS`, `GBP_LOCATIONS` |
| Merchant Center | `GMC_ACCOUNTS`, `GMC_DATA_SOURCES`, `GMC_PRODUCTS` (sample) |
| BigQuery | `BQ_DATASETS`, `BQ_GA4_TABLES`, `BQ_GA4_EXPORT_LINKS` |
| AdSense | `ADSENSE_ACCOUNTS`, `ADSENSE_SITES`, `ADSENSE_ADUNITS` |

It also writes a `DASHBOARD` tab, a `LOGS` tab with API errors, and an HTML view under `Extensions > Addocu > Interactive Dashboard`. Runs after the first one are incremental; use `Force Full Audit (Reset Incremental)` if you want to pull everything from scratch.

There are also two extra menus in the repo, free for everyone even though a few items still say `(PRO)` in the menu text:
- BigQuery checks on a GA4 export (`BQ_ANOMALIES`, `BQ_PARAM_HEALTH`, `BQ_DATA_INVENTORY`, `CONFIG_AUDIT`).
- Governance checks (`GA4_USER_ACCESS`, `BQ_ZOMBIE_HUNTER`).

## How to install

Marketplace version: install [Addocu from Google Workspace Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610), open a spreadsheet, then go to `Extensions > Addocu > Configure Addocu`.

Self-hosted with [clasp](https://github.com/google/clasp):

```bash
git clone https://github.com/Addocu/addocu.git
cd addocu
clasp create --type sheets --title Addocu
clasp push
```

More in [docs/installation.md](docs/installation.md).

## Things that trip people up

- **Same Google account in Chrome and Sheets.** If Chrome is logged into one profile and Sheets into another, Apps Script throws `PERMISSION_DENIED`. See [docs/troubleshooting.md](docs/troubleshooting.md).
- **Ignore the API key box.** The sidebar still has an old Google Cloud API key input, but `getAPIKey()` isn't called anywhere. Leave it blank; everything uses OAuth.
- **Google Ads needs a developer token.** Grab it from your MCC under `Tools > API Center` and paste it in the sidebar ([docs/configuration.md](docs/configuration.md)).
- **Viewer access is enough.** If your account can't see a property or container, Addocu skips it and logs a line in `LOGS`.

## Scopes and privacy

Everything runs in Apps Script inside your own Google account, with no backend server. Settings stay in `PropertiesService.getUserProperties()`.

Addocu only reads data. Four Google APIs (`adwords`, `content`, `business.manage`, `datastudio`) don't have a `.readonly` scope, so Apps Script has to ask for the full one. The `POST` requests in those files are search/query calls only. Full scope list: [appsscript.json](appsscript.json).

## Files

One `.js` file per product at the root (`ga4.js`, `gtm.js`, `google_ads.js`, etc.), plus `coordinator.js` (menus and orchestration), `utilities.js` (auth/HTTP), `sync_state.js` (incremental cache), `bigquery_alerts.js`, `ga4_governance.js`, `configuration.html`, and `interactive_dashboard.html`.

## Contributing and license

PRs and bug reports are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md).

Licensed under [CC BY-NC-SA 4.0](LICENSE). Use it for yourself or client audits with attribution; don't resell it or derivatives, and keep the same license if you publish changes.

Not affiliated with Google LLC.

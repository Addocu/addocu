# Addocu

A Google Sheets add-on that documents a Google marketing stack. It reads the configuration of your GA4 properties, GTM containers, Looker Studio reports and seven other Google products, and writes it into sheets you can filter, share and diff.

<p align="center"><img src="docs/addocu_logo.png" alt="Addocu" width="200"></p>

## What it audits

Each audit writes one or more sheets in the active spreadsheet.

| Product | Sheets |
|---|---|
| Google Analytics 4 | `GA4_PROPERTIES`, `GA4_DATA_STREAMS`, `GA4_CUSTOM_DIMENSIONS`, `GA4_CUSTOM_METRICS`, `GA4_CHANGE_HISTORY` (last 30 days) |
| Google Tag Manager | `GTM_TAGS`, `GTM_TRIGGERS`, `GTM_VARIABLES` (flags variables nothing references) |
| Looker Studio | `LOOKER_STUDIO` (reports and data sources) |
| Search Console | `GSC_SITES`, `GSC_SITEMAPS` |
| YouTube | `YOUTUBE_CHANNELS`, `YOUTUBE_PLAYLISTS` |
| Google Ads | `GOOGLE_ADS_CAMPAIGNS`, `GOOGLE_ADS_CONVERSIONS`, `GOOGLE_ADS_AUDIENCES` |
| Business Profile | `GBP_ACCOUNTS`, `GBP_LOCATIONS` |
| Merchant Center | `GMC_ACCOUNTS`, `GMC_DATA_SOURCES`, `GMC_PRODUCTS` (sample) |
| BigQuery | `BQ_DATASETS`, `BQ_GA4_TABLES`, `BQ_GA4_EXPORT_LINKS` |
| AdSense | `ADSENSE_ACCOUNTS`, `ADSENSE_SITES`, `ADSENSE_ADUNITS` |

On top of that:

- `DASHBOARD` and an interactive dashboard (`Extensions > Addocu > Interactive Dashboard`) summarise the counts.
- `LOGS` records every API call and error.
- Repeat audits are incremental. `Force Full Audit` resets that.
- A **BigQuery** menu runs checks over a GA4 BigQuery export: anomaly alerts (`BQ_ANOMALIES`), parameter fill rates (`BQ_PARAM_HEALTH`), parameter inventory (`BQ_DATA_INVENTORY`) and suggested alert rules (`CONFIG_AUDIT`). They are labelled PRO in the menu, but every user can run them.
- A **Governance** menu lists GA4 user access (`GA4_USER_ACCESS`) and dimensions that no longer receive data (`BQ_ZOMBIE_HUNTER`).

## Install

**From the Marketplace:** install [Addocu from the Google Workspace Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610), open a spreadsheet, then `Extensions > Addocu > Configure Addocu`.

**Self-hosted:** deploy the code to your own Apps Script project with [clasp](https://github.com/google/clasp):

```bash
git clone https://github.com/Addocu/addocu.git && cd addocu
clasp create --type sheets --title Addocu
clasp push
```

Details in [docs/installation.md](docs/installation.md).

## Setup

- **Sign-in is OAuth.** Authorise the scopes when prompted. The configuration sidebar still shows a Google Cloud API key field from older versions. No API call uses it, so leave it empty.
- **Google Ads needs a developer token** from your Ads API Center. Paste it in the sidebar ([docs/configuration.md](docs/configuration.md#google-ads-developer-token-v30)).
- **You need Viewer access** (or higher) on whatever you want audited.
- **Use one Google account.** Use the same Google account in the browser and in Sheets. A mismatch is the most common cause of `PERMISSION_DENIED`. `Extensions > Addocu > Troubleshooting` has an account check and a re-authorisation flow. More in [docs/troubleshooting.md](docs/troubleshooting.md).

## Permissions and data

Addocu runs entirely in Apps Script under your account. It calls Google APIs only, and stores its settings in your user properties (`PropertiesService.getUserProperties()`).

It only reads, but some scopes it requests allow writing:

- Google Ads (`adwords`), Merchant Center (`content`), Business Profile (`business.manage`) and Looker Studio (`datastudio`) have no read-only scope, so the add-on requests the full one.
- The code issues no write calls to these APIs. Its `POST` requests are search and report queries.
- Everything else uses `.readonly` scopes.

The full list is in [appsscript.json](appsscript.json).

## Project layout

One file per product (`ga4.js`, `gtm.js`, `looker_studio.js`, `google_ads.js`, `search_console.js`, …), with these supporting files:

- `coordinator.js`: menu and audit orchestration
- `utilities.js`: auth and HTTP helpers
- `sync_state.js`: incremental audits
- `bigquery_alerts.js` and `ga4_governance.js`: the BigQuery and Governance menus
- `configuration.html` and `interactive_dashboard.html`: the UI

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Use [Discussions](https://github.com/Addocu/addocu/discussions) for questions, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## License

[CC BY-NC-SA 4.0](LICENSE): free to use, modify and share, including for client work, with attribution. You may not sell it or a derivative, and modified versions must use the same license.

Addocu is not affiliated with Google LLC. Google Analytics, Google Tag Manager, Looker Studio and Google Workspace are trademarks of Google LLC.

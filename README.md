# Addocu

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

<p align="center"><img src="docs/addocu_logo_badge.png" alt="Addocu" width="360"></p>

Addocu is a free Google Sheets add-on that lists the configuration of your Google Analytics 4, Google Tag Manager and Looker Studio accounts in a spreadsheet. Use it to document a setup, review one you have inherited, or compare it with an earlier audit.

I built it after losing too many hours to documenting accounts by hand.

Addocu is in open beta and available on the [Google Workspace Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610).

## What it audits

Google Analytics 4: properties with their data retention settings, data streams, custom dimensions and metrics, key events, audiences, channel groups, calculated metrics, and links to other products.

Google Tag Manager: tags, triggers and variables in the workspaces you choose. Each tag is listed with its status, consent settings and triggers. Addocu also marks the triggers and variables that nothing uses.

Looker Studio: reports and data sources, with owner, dates and URL.

The dashboard shows the totals for each service, how the counts change between audits, and what to review: tags without a trigger, paused tags, unused triggers and variables, GA4 properties with two-month data retention, and web streams with enhanced measurement off. You can export its data as JSON.

## Get started

You need read access to the accounts you want to audit, and a browser session with a single Google account signed in. Google does not support add-ons when several accounts are signed in, so use a separate Chrome profile or an incognito window if you have more than one.

1. Install Addocu from the [Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610) and accept the permissions.
2. In a Google Sheet, open Extensions > Addocu > Configure audit.
3. Click Test connections, then Run audit.

Each type of element gets its own sheet, such as `GA4_PROPERTIES`, `GTM_TAGS` or `LOOKER_STUDIO`. The [configuration guide](docs/configuration.md) lists all of them and explains the filters. For errors, see the [troubleshooting guide](docs/troubleshooting.md).

## Permissions and data

Addocu uses the permissions of the account that authorizes it. You do not need an API key.

| Permission | Used for |
|---|---|
| Google Sheets (current spreadsheet only) | Write the audit sheets |
| Google Analytics (read only) | Read the GA4 configuration |
| Google Tag Manager (read only) | Read tags, triggers and variables |
| Looker Studio | List reports and data sources |
| External requests | Call the Google APIs |
| Script storage | Save your filters and service selection |
| Email address | Identify the account in the account check and the log |

Addocu only sends read requests to these services and never changes their configuration. The results are written to your spreadsheet. The code runs in Google Apps Script, and there is no Addocu server.

## Development

Addocu is written in Google Apps Script. The [installation guide](docs/installation.md#install-from-source) explains how to run it from source.

| File | Contents |
|---|---|
| `appsscript.json` | Manifest and OAuth scopes |
| `coordinator.js` | Menu, sidebar and full audit |
| `ga4.js`, `gtm.js`, `looker_studio.js` | One audit per service |
| `utilities.js` | Authentication, requests with retries, and sheet writing |
| `dashboard.js`, `dashboard_functions.js` | `DASHBOARD` sheet and dashboard data |
| `diagnostics.js`, `auth_recovery.js`, `permission_recovery.js` | Connection tests and permission errors |
| `logging.js` | `LOGS` sheet |
| `configuration.html`, `interactive_dashboard.html` | Sidebar and dashboard |

Run the tests with `node --test`. To contribute, read [CONTRIBUTING.md](CONTRIBUTING.md).

## Planned

Google Ads, Search Console, BigQuery, scheduled audits, change alerts and AI analysis are planned for Addocu Pro, a separate paid product. This add-on will stay free.

## License

[CC BY-NC-SA 4.0](LICENSE). You can use, share and adapt Addocu, including for client work, if you credit the project and publish your changes under the same license. You cannot sell it or a version of it.

## Support

Report bugs in [GitHub issues](https://github.com/Addocu/addocu/issues) or write to hello@addocu.com. The website is [addocu.com](https://www.addocu.com).

Addocu is not affiliated with Google LLC. Google Analytics, Google Tag Manager, Looker Studio and Google Workspace are trademarks of Google LLC.

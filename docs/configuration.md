# Configuration Guide

Addocu needs no API key. It reads Google Analytics 4, Google Tag Manager and Looker Studio with the permissions of the Google account that authorizes it.

## Before you start

- Use a browser session with a single Google account signed in: a Chrome profile or an incognito window. Google does not support add-ons with several accounts signed in, and the sidebar fails in that case.
- That account needs read access to the GA4 properties, GTM containers and Looker Studio reports you want to audit.

## Configure and run an audit

1. In Google Sheets, open **Extensions → Addocu → Configure audit**.
2. Accept the permissions Google asks for.
3. Click **Test connections** and check the status of each service.
4. Choose the services to audit.
5. Click **Run audit**.

You can also run the audit from the menu, with **Run full audit** or the option for a single service.

## Filters

Open **Filters** in the sidebar. Separate values with commas.

| Filter | Example | If empty |
|---|---|---|
| GA4 properties | `properties/123456789` | All accessible properties |
| GTM containers | `GTM-XXXXXXX` | All accessible containers |
| GTM workspaces | `Default Workspace, Marketing Team` | The default workspace of each container |

The filters and the service selection are saved when you run an audit from the sidebar, and menu audits use them too.

## Generated sheets

| Service | Sheets |
|---|---|
| GA4 | `GA4_PROPERTIES`, `GA4_CUSTOM_DIMENSIONS`, `GA4_CUSTOM_METRICS`, `GA4_DATA_STREAMS`, `GA4_KEY_EVENTS`, `GA4_LINKS`, `GA4_AUDIENCES`, `GA4_CHANNEL_GROUPS`, `GA4_CALCULATED_METRICS` |
| GTM | `GTM_TAGS`, `GTM_VARIABLES`, `GTM_TRIGGERS` |
| Looker Studio | `LOOKER_STUDIO`, `LOOKER_DATA_SOURCES` |
| Addocu | `DASHBOARD`, `ACTIVITY_HISTORY`, `LOGS` |

## Data storage

- Audit results are written only to your spreadsheet.
- Filters are stored in your Apps Script user properties, separate from those of other users.

**Next:** [Troubleshooting Guide](troubleshooting.md)

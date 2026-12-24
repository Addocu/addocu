# Configuration

Open `Extensions > Addocu > Configure Addocu`. Everything you save goes into `PropertiesService.getUserProperties()` in Apps Script.

## OAuth and the old API key field

Addocu authenticates with `ScriptApp.getOAuthToken()`. There's still an API key box in the sidebar left over from v1, but `getAPIKey()` has no callers anymore, so leave it empty.

## Google Ads developer token

Google Ads won't work with OAuth alone. You also need a developer token:

1. In your Google Ads MCC, go to `Tools > API Center`.
2. Copy the developer token. Test tokens only work on test accounts; production accounts need Basic or Standard access.
3. Paste it into the sidebar and save.

Queries target Google Ads API v26 (`googleads.googleapis.com/v26`).

## OAuth scopes

All scopes are listed in [appsscript.json](../appsscript.json).

Read-only scopes:
- `spreadsheets.currentonly` (only the active spreadsheet)
- `analytics.readonly` (GA4)
- `tagmanager.readonly` (GTM)
- `webmasters.readonly` (Search Console)
- `youtube.readonly` (YouTube)
- `bigquery.readonly` (BigQuery)
- `adsense.readonly` (AdSense)

Full scopes (Google doesn't provide a read-only scope for these four):
- `adwords` (Google Ads)
- `content` (Merchant Center)
- `business.manage` (Google Business Profile)
- `datastudio` (Looker Studio)

Addocu doesn't modify any account. The `POST` requests in those modules are only search/report endpoints.

## Permissions and incremental runs

Viewer (or read-only) access on each property, container, or account is enough. Anything your user can't access gets skipped and written to `LOGS`.

After the first run, `sync_state.js` caches state so repeat audits run faster. To pull everything fresh, use `Extensions > Addocu > Force Full Audit (Reset Incremental)` or `Extensions > Addocu > Tools > Clear Sync State`.

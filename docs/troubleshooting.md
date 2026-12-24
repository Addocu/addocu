# Troubleshooting

## `PERMISSION_DENIED` or "server error while reading from storage"

Almost always caused by having Chrome logged into one Google account and Google Sheets open in another.

1. Check the profile picture in the top right of Chrome and compare it with the account icon inside Sheets.
2. If they don't match, sign out of extra accounts or open a separate Chrome profile with only the account you want to audit with.
3. Reload the Sheet and run `Extensions > Addocu > Troubleshooting > Verify Accounts (IMPORTANT)`.

## `UrlFetchApp.fetch` or "Required permissions not granted"

Happens when a scope wasn't accepted during install or a new scope was added later.

1. Run `Extensions > Addocu > Troubleshooting > Force All Permissions`.
2. Accept every scope on the consent screen.
3. If the prompt doesn't show up, revoke Addocu at [myaccount.google.com/permissions](https://myaccount.google.com/permissions), reload the Sheet (or try an incognito window with one account), and authorize again.

## Seeing which APIs fail

Run `Extensions > Addocu > Tools > Test Connections` (or `Troubleshooting > Simplified Diagnostics`). Exact HTTP status codes and API errors end up in the `LOGS` tab.

## Google Ads 401, 403, or empty tabs

- Check that your developer token is saved in `Configure Addocu`.
- Test tokens only work on Google Ads test accounts; live accounts need Basic or Standard access.
- Look at `LOGS` for the exact message from `googleads.googleapis.com/v26`.

## Empty `GA4_CHANGE_HISTORY` tab

Either nothing changed in the property over the last 30 days, or your user doesn't have account-level Viewer access (some change history calls require access at the GA4 account level, not just the property).

## GTM variable shows as "Unused" even though it's used

The check looks for `{{Variable Name}}` in tag, trigger, and variable parameters. If a variable name is assembled dynamically in Custom JS or Custom HTML, it won't catch it.

## 6-minute Apps Script timeout

Apps Script kills any execution at 6 minutes. On big accounts, run single-product audits (`Audit GA4`, `Audit GTM`, etc.) instead of `Audit Complete Stack`, and narrow the BigQuery date range in the sidebar before running BQ checks.

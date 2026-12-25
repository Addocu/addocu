# Troubleshooting Guide

## "Authorization is required to perform that action" or "PERMISSION_DENIED"

**Typical sign:** the Addocu menu works, but the sidebar or the dashboard buttons fail.

**Likely cause:** several Google accounts are signed in to the same browser session. Google [does not support](https://developers.google.com/apps-script/guides/support/troubleshooting) add-ons in that case.

**Solution (either one):**

1. Open the spreadsheet in an incognito window, signed in only to the account that uses Addocu.
2. Use a separate Chrome profile with only that account signed in.

If only one account is signed in, reauthorize the add-on as described below.

## "You do not have permission to call UrlFetchApp.fetch" or missing permissions

**Cause:** some permissions were not accepted.

**Solution:** go to **Extensions → Addocu → Troubleshooting → Reauthorize permissions** and accept everything Google asks for.

If it still fails, revoke the access and grant it again:

1. Open [your Google Account connections](https://myaccount.google.com/connections).
2. Find **Addocu** and remove its access.
3. Run **Extensions → Addocu → Audit GA4** and accept the permissions.

## A service returns no data

1. Check that the account can open that property, container or report in Google's own interface.
2. Clear the filters in **Filters** and run the audit again.
3. Run **Extensions → Addocu → Troubleshooting → Test connections**.
4. Read the `LOGS` sheet for the exact error.

On a managed Google Workspace account, an administrator may also have restricted third-party add-ons.

## Contact support

Write to hello@addocu.com with:

- The exact error message and the menu option or button that caused it
- Whether more than one Google account is signed in to the browser
- Account type: personal or Google Workspace
- The related rows of the `LOGS` sheet

# Security Policy

## Supported versions

Only the version on the [Google Workspace Marketplace](https://workspace.google.com/marketplace/app/addocu/322419218610) (2.2.x) gets security fixes. The `legacy-enterprise` branch is not maintained.

## Report a vulnerability

Do not open a public issue. Use [private vulnerability reporting](https://github.com/Addocu/addocu/security/advisories/new) or write to hello@addocu.com with:

- A description of the problem and its impact
- The steps to reproduce it

One person maintains Addocu, so there is no guaranteed response time. Security reports come before any other work. With your permission, the advisory will credit you.

## How Addocu handles data

- It only sends read requests to Google Analytics, Google Tag Manager and Looker Studio, and never changes their configuration.
- It uses Google's OAuth authorization. It does not ask for or store passwords or API keys.
- Audit results are written to your spreadsheet. There is no Addocu server.
- Filters and the service selection are stored in your Apps Script user properties, separate from those of other users.
- If the add-on fails, Google Apps Script can record the error message in the Google Cloud project of Addocu. The [privacy policy](https://www.addocu.com/privacy) explains it.

You can remove access at any time in [your Google Account connections](https://myaccount.google.com/connections).

## Secret scanning

[TruffleHog](https://github.com/trufflesecurity/trufflehog) scans every pull request and every push to `main`.

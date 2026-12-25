# Installation Guide

## Before you start

Use a browser session with a single Google account signed in: a Chrome profile or an incognito window. Google [does not support](https://developers.google.com/apps-script/guides/support/troubleshooting) add-ons with several accounts signed in. The account must have read access to the data you want to audit.

## Install from Google Workspace Marketplace

1. Open the [Google Workspace Marketplace](https://workspace.google.com/marketplace) and search for **Addocu**.
2. Click **Install**.
3. Accept all the permissions Google asks for. Without them, some services cannot be audited.

## First audit

1. Open a Google Sheet and go to **Extensions → Addocu → Configure audit**.
2. Click **Test connections**.
3. Click **Run audit** and wait for it to finish.

See the [Configuration Guide](configuration.md) for filters and the list of generated sheets.

## Install from source

For development. It needs a [standard Google Cloud project](https://developers.google.com/apps-script/guides/cloud-platform-projects) linked to the script.

1. In that project, enable the Google Analytics Admin API, the Tag Manager API and the Looker Studio API, and configure the OAuth consent screen.
2. Create a project at [script.google.com](https://script.google.com) and link it to the Cloud project in **Project Settings**.
3. Copy the `.js` and `.html` files and `appsscript.json` into it.
4. Go to **Deploy → Test deployments** and run the add-on in a test spreadsheet.

## Help

- [Troubleshooting Guide](troubleshooting.md)
- hello@addocu.com

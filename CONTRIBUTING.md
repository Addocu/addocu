# Contributing

PRs for bug fixes, Google API version bumps, and doc corrections are always welcome.

## Setup

All `.js`, `.html`, and `appsscript.json` files live at the root of the repo.

```bash
git clone https://github.com/<your-user>/addocu.git
cd addocu
clasp create --type sheets --title "Addocu Dev"
clasp push
```

Test in a Google Sheet with `Extensions > Addocu > Tools > Test Connections` and the audit you changed.

## Rules of thumb

- One fix or change per PR.
- Keep Addocu strictly read-only. Don't add API calls that mutate user accounts, even where Google's OAuth scope allows writes.
- Don't commit tokens, API keys, OAuth secrets, or real client account IDs.
- Update `README.md` or `docs/` if you rename a tab, menu item, or OAuth scope.
- Say in the PR whether you ran it against a real Google account or only checked the API schema.

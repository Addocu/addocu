# Contributing to Addocu

Bug reports, fixes, documentation and translations are welcome.

## Report a bug or suggest a feature

Search the [existing issues](https://github.com/Addocu/addocu/issues) first. For a bug, include the steps to reproduce it, your browser, your account type (personal or Google Workspace) and the related rows of the `LOGS` sheet. For a feature, describe the problem you want to solve.

Remove account IDs, email addresses and client data before posting.

## Set up the project

You need a Google account with access to GA4, GTM or Looker Studio, and Node.js for the tests.

1. Fork the repository and clone your fork.
2. Follow [Install from source](docs/installation.md#install-from-source) to run the add-on in a test spreadsheet.
3. Run the tests with `node --test`.

The [README](README.md#development) describes what each file contains. All `.js` files share one global scope in Apps Script, so function and constant names must be unique across files.

## Code

- Write names, comments and interface text in English.
- Use JSDoc for functions. Comment the reason for a decision when the code does not show it.
- Send requests through the helpers in `utilities.js`, which handle authentication, retries and errors.
- Only send read requests to the audited services.
- Never log tokens or put them in error messages.
- Follow [DESIGN.md](DESIGN.md) for the sidebar and the dashboard.

An error message must say what happened and what the user can do about it.

## Send a pull request

Keep each pull request to one change. Add a test when you change how data is read or counted, and update the documentation when you change a menu, a sheet or a permission. Describe how you tested it, and add screenshots if the interface changes.

A new OAuth scope requires a new Google verification of the add-on, so open an issue before adding one.

## Conduct

Be respectful and discuss the work, not the person. Harassment, discrimination, spam and sharing other people's private information are not accepted.

Questions: hello@addocu.com.

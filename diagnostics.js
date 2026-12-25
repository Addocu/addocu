/**
 * @fileoverview Connection diagnostics and account troubleshooting.
 */

/**
 * Shows how to check that a single Google account is in use.
 */
function showAccountVerification() {
  const ui = SpreadsheetApp.getUi();
  ui.alert(
    'Check signed-in accounts',
    'Google does not support add-ons when several Google accounts are signed in to the same browser. ' +
    'The Addocu menu works, but the sidebar and the dashboard buttons fail.\n\n' +
    'Click your profile picture at the top right of this spreadsheet to see the accounts.\n\n' +
    'If there are several, open this spreadsheet in an incognito window, or in a Chrome profile, with only the account you use for Addocu.\n\n' +
    'If there is only one, use Extensions > Addocu > Troubleshooting > Reauthorize permissions.',
    ui.ButtonSet.OK
  );
}

/**
 * Checks the basic permissions and then each service API.
 * @returns {string[][]} Rows of [service, account, status, message]. status is OK or ERROR.
 */
function simplifiedConnectionDiagnostics() {
  const services = [
    { id: 'ga4', name: 'Google Analytics 4 Admin API' },
    { id: 'gtm', name: 'Google Tag Manager API' },
    { id: 'looker', name: 'Looker Studio API' }
  ];
  const needsPermission = 'Needs permission';

  if (!testBasicPermissionsEnhanced().success) {
    return services.map(({ name }) => [name, '', 'ERROR', needsPermission]);
  }

  return services.map(({ id, name }) => {
    try {
      const result = validateService(id);
      if (result.status === 'OK') return [name, result.account || 'Connected', 'OK', 'Connected'];
      const denied = result.status === 'PERMISSION_ERROR' || result.status === 'AUTH_ERROR';
      return [name, '', 'ERROR', denied ? needsPermission : result.message || 'Unknown error'];
    } catch (e) {
      logError('DIAGNOSTIC', `Error testing ${id}: ${e.message}`);
      return [name, '', 'ERROR', e.message];
    }
  });
}

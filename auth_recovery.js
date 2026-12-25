/**
 * @fileoverview Authorization recovery.
 */

/**
 * Asks for the missing permissions. If none is missing, explains how to grant them again.
 */
function forcedPermissionReauthorization() {
  // Ends the execution and shows Google's authorization prompt when a permission is missing
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);

  const ui = SpreadsheetApp.getUi();
  ui.alert(
    'All permissions are granted',
    'If Addocu still fails, remove its access and grant it again:\n\n' +
    '1. Open https://myaccount.google.com/connections\n' +
    '2. Find Addocu and remove its access.\n' +
    '3. Come back here, run any audit from the Addocu menu and accept all the permissions.',
    ui.ButtonSet.OK
  );
}


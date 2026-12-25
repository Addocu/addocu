/**
 * @fileoverview Permission checks and first-run configuration.
 */

/**
 * Checks access to the spreadsheet, user properties, OAuth token and UI.
 * @returns {{success: boolean, permissions: Object<string, boolean>, errors: string[]}}
 */
function testBasicPermissionsEnhanced() {
  const results = {
    success: true,
    permissions: {},
    errors: []
  };
  
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    results.permissions.spreadsheet = !!ss;
  } catch (error) {
    results.permissions.spreadsheet = false;
    results.errors.push(`Spreadsheet: ${error.message}`);
    results.success = false;
  }
  
  try {
    const userProps = PropertiesService.getUserProperties();
    userProps.setProperty('ADDOCU_PERMISSION_TEST', Date.now().toString());
    const testValue = userProps.getProperty('ADDOCU_PERMISSION_TEST');
    results.permissions.userProperties = !!testValue;
  } catch (error) {
    results.permissions.userProperties = false;
    results.errors.push(`UserProperties: ${error.message}`);
    results.success = false;
  }
  
  try {
    const token = ScriptApp.getOAuthToken();
    results.permissions.oauth = !!token;
  } catch (error) {
    results.permissions.oauth = false;
    results.errors.push(`OAuth: ${error.message}`);
    results.success = false;
  }
  
  try {
    const ui = SpreadsheetApp.getUi();
    results.permissions.ui = !!ui;
  } catch (error) {
    results.permissions.ui = false;
    results.errors.push(`UI: ${error.message}`);
    results.success = false;
  }
  
  return results;
}

/**
 * Saves the default settings the first time the add-on is used.
 */
function initializeUserConfigurationSafe() {
  try {
    const userProperties = PropertiesService.getUserProperties();
    
    const existingConfig = userProperties.getProperty('ADDOCU_INITIALIZED');
    
    if (!existingConfig) {
      const defaultConfig = {
        'ADDOCU_INITIALIZED': 'true',
        'ADDOCU_FIRST_TIME': 'true',
        'ADDOCU_SYNC_GA4': 'true',
        'ADDOCU_SYNC_GTM': 'true', 
        'ADDOCU_SYNC_LOOKER': 'true',
        'ADDOCU_LOG_LEVEL': 'INFO',
        'ADDOCU_LOG_RETENTION': '30',
        'ADDOCU_REQUEST_TIMEOUT': '60',
        'ADDOCU_SYNC_FREQUENCY': 'manual'
      };
      
      userProperties.setProperties(defaultConfig);
      
      logEvent('INIT', 'Initial user configuration created');
    } else {
      logEvent('INIT', 'User configuration already exists');
    }
    
  } catch (error) {
    logError('INIT', `Error initializing user configuration: ${error.message}`);
    // Not rethrown: the add-on works without saved settings
  }
}

/**
 * @returns {string} Email of the active user, or a placeholder if it is not available.
 */
function getUserEmailSafe() {
  try {
    return Session.getActiveUser().getEmail() || 'unknown@unknown.com';
  } catch (error) {
    logError('EMAIL_SAFE', `Error getting user email: ${error.message}`);
    return 'permission-error@unknown.com';
  }
}

/**
 * @fileoverview Add-on entry points: menu, sidebar, dashboard and audit orchestration.
 */

// =================================================================
// INSTALLATION AND MENU
// =================================================================

/**
 * Runs when a user installs the add-on.
 * @param {Object} e - Apps Script event object.
 */
function onInstall(e) {
  onOpen(e);
  
  logEvent('INSTALL', `Addocu installed for user: ${Session.getActiveUser().getEmail()}`);
  flushLogs();
}

/**
 * Builds the menu when a spreadsheet is opened.
 * @param {Object} e - Apps Script event object.
 */
function onOpen(e) {
  try {
    SpreadsheetApp.getUi()
      .createAddonMenu()
      .addItem('Configure audit', 'openConfigurationSidebar')
      .addItem('Run full audit', 'startCompleteAudit')
      .addItem('Open dashboard', 'openHtmlDashboard')
      .addSeparator()
      .addItem('Audit GA4', 'syncGA4WithUI')
      .addItem('Audit GTM', 'syncGTMWithUI')
      .addItem('Audit Looker Studio', 'syncLookerStudioWithUI')
      .addSeparator()
      .addSubMenu(SpreadsheetApp.getUi().createMenu('Tools')
        .addItem('Update DASHBOARD sheet', 'generateManualDashboard')
        .addItem('Delete old logs', 'cleanupLogsUI')
      )
      .addSubMenu(SpreadsheetApp.getUi().createMenu('Troubleshooting')
        .addItem('Test connections', 'diagnoseConnections')
        .addItem('Check signed-in accounts', 'showAccountVerification')
        .addItem('Reauthorize permissions', 'forcedPermissionReauthorization')
      )
      .addToUi();
  } catch (error) {
    try {
      SpreadsheetApp.getUi()
        .createAddonMenu()
        .addItem('Reauthorize permissions', 'forcedPermissionReauthorization')
        .addItem('Test connections', 'diagnoseConnections')
        .addToUi();
    } catch (e) {
      console.error('Critical error creating Addocu menu:', e.message);
    }
  }
}

// =================================================================
// SIDEBAR AND DASHBOARD WINDOWS
// =================================================================

/**
 * Opens the configuration sidebar.
 */
function openConfigurationSidebar() {
  try {
    const html = HtmlService.createHtmlOutputFromFile('configuration')
      .setTitle('Configure audit')
      .setWidth(320);
    
    SpreadsheetApp.getUi().showSidebar(html);
    
    logEvent('CONFIG', 'Configuration sidebar opened');
  } catch (e) {
    logError('CONFIG', `Error opening sidebar: ${e.message}`);
    SpreadsheetApp.getUi().alert(
      'Could not open the sidebar',
      e.message,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

/**
 * Opens the interactive dashboard in a modal dialog. The data is embedded in the page
 * because google.script.run fails when the browser holds several Google accounts,
 * while menu actions still work.
 */
function openHtmlDashboard() {
  try {
    const template = HtmlService.createTemplateFromFile('interactive_dashboard');
    // Audited names may contain "</script>", so "<" is escaped
    template.initialData = JSON.stringify(getHtmlDashboardData()).replace(/</g, '\\u003c');

    const html = template.evaluate()
      .setWidth(1400)
      .setHeight(850);
    
    SpreadsheetApp.getUi().showModalDialog(html, 'Addocu dashboard');
    
    logEvent('DASHBOARD', 'HTML dashboard opened');
  } catch (e) {
    logError('DASHBOARD', `Error opening dashboard: ${e.message}`);
    SpreadsheetApp.getUi().alert(
      'Could not open the dashboard',
      e.message,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

/**
 * Opens the interactive dashboard. Called from configuration.html.
 */
function openDashboard() {
  return openHtmlDashboard();
}

// =================================================================
// CONFIGURATION AND AUDIT
// =================================================================

/**
 * Reads the saved filters and service selection. Used by the sidebar and the menu.
 * @returns {Object} Configuration. If it cannot be read, defaults plus permissionsError.
 */
function getUserConfig() {
  try {
    const saved = PropertiesService.getUserProperties().getProperties();
    return {
      ga4Properties: saved.ADDOCU_GA4_PROPERTIES_FILTER || '',
      gtmContainers: saved.ADDOCU_GTM_FILTER || '',
      gtmWorkspaces: saved.ADDOCU_GTM_WORKSPACES_FILTER || '',
      syncGA4: saved.ADDOCU_SYNC_GA4 !== 'false',
      syncGTM: saved.ADDOCU_SYNC_GTM !== 'false',
      syncLooker: saved.ADDOCU_SYNC_LOOKER !== 'false'
    };
  } catch (e) {
    logError('CONFIG', `Error reading configuration: ${e.message}`);
    return {
      ga4Properties: '', gtmContainers: '', gtmWorkspaces: '',
      syncGA4: true, syncGTM: true, syncLooker: true,
      permissionsError: true, permissionsErrorMessage: e.message
    };
  }
}

/**
 * Handles the onFileScopeGrantedTrigger declared in appsscript.json.
 * @param {Object} e - Apps Script event object.
 */
function onFileScopeGranted(e) {
  try {
    logEvent('PERMISSIONS', `File permissions granted for user: ${Session.getActiveUser().getEmail()}`);
    
    initializeUserConfigurationSafe();
    
    logEvent('PERMISSIONS', 'File permission initialization completed');
    
  } catch (error) {
    logError('PERMISSIONS', `Error in onFileScopeGranted: ${error.message}`);
    // Not rethrown: the add-on works with default settings
  }
}

/**
 * Saves the sidebar selection and runs the audit.
 * @param {{services: string[], filters: Object<string, string[]>}} auditConfig - Services and filters.
 * @returns {Object} Result of executeCompleteAudit.
 */
function executeAuditWithFilters(auditConfig) {
  const filters = auditConfig.filters || {};
  const userProperties = PropertiesService.getUserProperties();
  const saveFilter = (key, values) => {
    // An empty filter means "audit everything", so the saved one is removed
    if (values && values.length > 0) userProperties.setProperty(key, values.join(','));
    else userProperties.deleteProperty(key);
  };
  saveFilter('ADDOCU_GA4_PROPERTIES_FILTER', filters.ga4Properties);
  saveFilter('ADDOCU_GTM_FILTER', filters.gtmContainers);
  saveFilter('ADDOCU_GTM_WORKSPACES_FILTER', filters.gtmWorkspaces);
  const services = auditConfig.services || [];
  userProperties.setProperties({
    ADDOCU_SYNC_GA4: String(services.includes('ga4')),
    ADDOCU_SYNC_GTM: String(services.includes('gtm')),
    ADDOCU_SYNC_LOOKER: String(services.includes('looker'))
  });
  // Written by older versions; Looker Studio now uses OAuth
  userProperties.deleteProperty('ADDOCU_LOOKER_API_KEY');

  return executeCompleteAudit(services);
}

/**
 * Audits the given services in sequence. One failed service does not stop the rest.
 * @param {string[]} services - Any of 'ga4', 'gtm' and 'looker'.
 * @returns {Object} success, failures, totalRecords, sheetsCreated and duration in ms.
 *     success is true when at least one service completed.
 */
function executeCompleteAudit(services) {
  const startTime = Date.now();
  logEvent('AUDIT', `Starting complete audit: ${services.join(', ')}`);

  try {
    const syncs = { ga4: syncGA4Core, gtm: syncGTMCore, looker: syncLookerStudioCore }; // gitleaks:allow (function name)
    const results = {};
    services.forEach(service => { results[service] = syncs[service](); });

    const succeeded = services.filter(service => results[service].status === 'SUCCESS');
    const failures = services
      .filter(service => results[service].status !== 'SUCCESS')
      .map(service => `${service.toUpperCase()}: ${results[service].error}`);
    const totalRecords = succeeded.reduce((sum, service) => sum + results[service].records, 0);

    generateExecutiveDashboard();
    if (succeeded.length > 0) recordActivitySnapshot(Date.now() - startTime);

    const duration = Date.now() - startTime;
    logEvent('AUDIT', `Audit completed in ${Math.round(duration / 1000)}s. Total: ${totalRecords} records, ${failures.length} services failed`);
    flushLogs();

    return {
      success: succeeded.length > 0,
      error: succeeded.length > 0 ? undefined : failures.join('\n') || 'No services selected',
      services: services,
      failures: failures,
      totalRecords: totalRecords,
      sheetsCreated: succeeded.reduce((sum, service) => sum + SERVICE_SHEETS[service].length, 1), // Starts at 1 for DASHBOARD
      duration: duration
    };

  } catch (e) {
    const duration = Date.now() - startTime;
    logError('AUDIT', `Error in audit: ${e.message}`);
    flushLogs();
    return { success: false, error: e.message, duration: duration };
  }
}

// =================================================================
// AUDIT FROM THE MENU
// =================================================================

/**
 * Audits the services saved in the configuration and shows the result in an alert.
 */
function startCompleteAudit() {
  const config = getUserConfig();
  const services = [];
  if (config.syncGA4) services.push('ga4');
  if (config.syncGTM) services.push('gtm');
  if (config.syncLooker) services.push('looker');

  const ui = SpreadsheetApp.getUi();
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  // A negative timeout keeps the toast until the next one replaces it
  spreadsheet.toast('It can take several minutes in large accounts.', 'Audit in progress', -1);

  const result = executeCompleteAudit(services);
  spreadsheet.toast('The audit has ended.', 'Addocu', 1);

  if (result.success) {
    const message = `${result.totalRecords} elements in ${result.sheetsCreated} sheets, ${Math.round(result.duration / 1000)} s.` +
      (result.failures.length ? `\n\nThese services kept their previous data:\n${result.failures.join('\n')}` : '');
    ui.alert(result.failures.length ? 'Audit complete, with errors' : 'Audit complete', message, ui.ButtonSet.OK);
  } else {
    ui.alert('The audit did not finish', `${result.error}\n\nThe LOGS sheet has the details.`, ui.ButtonSet.OK);
  }
}

// =================================================================
// EXECUTIVE DASHBOARD SHEET
// =================================================================

/**
 * Regenerates the DASHBOARD sheet from the menu.
 */
function generateManualDashboard() {
  try {
    logEvent('DASHBOARD', 'Generating manual executive dashboard');
    
    generateExecutiveDashboard();
    
    SpreadsheetApp.getUi().alert(
      'DASHBOARD sheet updated',
      'It shows the elements and the last audit of each service.',
      SpreadsheetApp.getUi().ButtonSet.OK
    );
    
  } catch (e) {
    logError('DASHBOARD', `Error generating dashboard: ${e.message}`);
    SpreadsheetApp.getUi().alert(
      'Could not update the DASHBOARD sheet',
      e.message,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

/**
 * Writes the DASHBOARD sheet: asset count and last sync per service.
 */
function generateExecutiveDashboard() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let dashboardSheet = ss.getSheetByName('DASHBOARD');
    
    if (!dashboardSheet) {
      dashboardSheet = ss.insertSheet('DASHBOARD', 0);
    }
    
    dashboardSheet.clear();
    
    // Written row by row because each row has a different width
    dashboardSheet.getRange(1, 1).setValue('Addocu audit summary');
    dashboardSheet.getRange(2, 1).setValue(`Generated: ${formatDate(new Date())}`);
    dashboardSheet.getRange(3, 1).setValue('');
    dashboardSheet.getRange(4, 1).setValue('Services');
    
    const tableHeaders = ['Service', 'Status', 'Elements', 'Last audit'];
    dashboardSheet.getRange(5, 1, 1, 4).setValues([tableHeaders]);
    
    const servicesData = [['Google Analytics 4', 'ga4'], ['Google Tag Manager', 'gtm'], ['Looker Studio', 'looker']]
      .map(([name, service]) => {
        const lastUpdate = getLastUpdate(service.toUpperCase());
        return [name, lastUpdate === 'Never' ? 'Not audited yet' : 'Audited', countServiceElements(ss, service), lastUpdate];
      });
    
    dashboardSheet.getRange(6, 1, servicesData.length, 4).setValues(servicesData);
    
    dashboardSheet.getRange(1, 1).setFontSize(16).setFontWeight('bold');
    dashboardSheet.getRange(4, 1).setFontSize(14).setFontWeight('bold');
    dashboardSheet.getRange(5, 1, 1, 4).setFontWeight('bold').setBackground('#E8F0FE');
    
    dashboardSheet.autoResizeColumns(1, 4);
    
    logEvent('DASHBOARD', 'Executive dashboard updated');
    
  } catch (e) {
    logError('DASHBOARD', `Error generating executive dashboard: ${e.message}`);
  }
}

// =================================================================
// DIAGNOSTICS
// =================================================================

/**
 * Tests each service and shows the result in an alert.
 */
function diagnoseConnections() {
  const ui = SpreadsheetApp.getUi();
  try {
    const results = simplifiedConnectionDiagnostics();
    const failed = results.some(([, , status]) => status !== 'OK');
    const lines = results.map(([service, account, status, message]) => `${service}: ${status === 'OK' ? account : message}`);
    ui.alert(
      failed ? 'Some connections need attention' : 'All connections work',
      lines.join('\n') + (failed ? '\n\nTo grant missing permissions, use Extensions > Addocu > Troubleshooting > Reauthorize permissions.' : ''),
      ui.ButtonSet.OK
    );
  } catch (e) {
    ui.alert('Could not test the connections', e.message, ui.ButtonSet.OK);
  }
}


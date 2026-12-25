/**
 * @fileoverview Google Analytics 4 audit. Reads the Admin API and writes the GA4_* sheets.
 */

// =================================================================
// SHEET HEADERS
// =================================================================

const GA4_PROPERTIES_HEADERS = [
  'Property Name', 'Property ID', 'Property Path', 'Account Name', 'Account Path',
  'Currency Code', 'Time Zone', 'Created Time', 'Update Time', 'Industry Category',
  'Service Level', 'Analytics URL', 'Streams URL', 'Parent', 'Delete Time',
  'Data Retention', 'Reset User Data', 'Notes'
];
const GA4_DIMENSIONS_HEADERS = [
  'Property Name', 'Property ID', 'Display Name', 'Parameter Name', 'Scope',
  'Description', 'Disallow Ads Personalization', 'Archive Time', 'Property Created',
  'Property Updated', 'Notes'
];
const GA4_METRICS_HEADERS = [
  'Property Name', 'Property ID', 'Display Name', 'Parameter Name', 'Measurement Unit',
  'Scope', 'Description', 'Archive Time', 'Property Created', 'Property Updated',
  'Notes'
];
const GA4_STREAMS_HEADERS = [
  'Property Name', 'Property ID', 'Stream Name', 'Stream Type', 'Stream ID',
  'Measurement ID / Package / Bundle', 'Default URI', 'Stream Created',
  'Stream Updated', 'Property Created', 'Property Updated', 'Notes',
  'Enhanced Measurement', 'Enhanced Events'
];
const GA4_KEY_EVENTS_HEADERS = [
  'Property Name', 'Property ID', 'Event Name', 'Custom', 'Counting Method',
  'Deletable', 'Default Value', 'Created Time'
];
const GA4_LINKS_HEADERS = [
  'Property Name', 'Property ID', 'Link Type', 'Target Resource', 'Details', 'Created Time'
];
const GA4_AUDIENCES_HEADERS = [
  'Property Name', 'Property ID', 'Audience Name', 'Audience ID', 'Description',
  'Membership Days', 'Ads Personalization', 'Exclusion Duration', 'Trigger Event', 'Created Time'
];
const GA4_CHANNEL_GROUPS_HEADERS = [
  'Property Name', 'Property ID', 'Group Name', 'Group ID', 'Description',
  'Primary', 'System Defined', 'Channels'
];
const GA4_CALCULATED_METRICS_HEADERS = [
  'Property Name', 'Property ID', 'Display Name', 'Metric ID', 'Formula',
  'Metric Unit', 'Description', 'Restricted Type', 'Invalid Reference'
];

// =================================================================
// MENU ACTION
// =================================================================

/**
 * Audits GA4 and shows the result in an alert.
 */
function syncGA4WithUI() {
  const result = syncGA4Core();
  const ui = SpreadsheetApp.getUi();
  if (result.status === 'SUCCESS') {
    const details = result.details;
    const message = `Properties: ${details.properties}\n` +
      `Dimensions: ${details.dimensions}\n` +
      `Metrics: ${details.metrics}\n` +
      `Data streams: ${details.streams}\n` +
      `Key events: ${details.keyEvents}\n` +
      `Links (Google Ads, BigQuery, Firebase): ${details.links}\n` +
      `Audiences: ${details.audiences}\n` +
      `Channel groups: ${details.channelGroups}\n` +
      `Calculated metrics: ${details.calculatedMetrics}\n\n` +
      (details.failedRequests ? `${details.failedRequests} requests failed and their rows are missing. The LOGS sheet has the details.\n\n` : '') +
      `Total: ${result.records} elements\n` +
      `Time: ${Math.round(result.duration / 1000)}s`;
    ui.alert('GA4 audit complete', message, ui.ButtonSet.OK);
  } else {
    ui.alert(
      'The GA4 audit did not finish',
      `${result.error}\n\nThe LOGS sheet has the details.`,
      ui.ButtonSet.OK
    );
  }
}

// =================================================================
// SYNCHRONIZATION
// =================================================================

/**
 * Audits every accessible GA4 property, or only those in the saved filter.
 * If all the requests for a sheet fail, that sheet keeps its previous data.
 * @returns {Object} status, records and duration in ms, plus details or error.
 */
function syncGA4Core() {
  const startTime = Date.now();
  const results = {};

  try {
    logSyncStart('GA4_Complete', getAuthConfig('ga4').authUser);

    const properties = getGA4AccountsAndProperties();
    enrichPropertiesWithRetention(properties);
    results.properties = properties.length;
    writeDataToSheet('GA4_PROPERTIES', GA4_PROPERTIES_HEADERS, properties.map(p => processGA4Property(p.property, p.account)));

    let failedRequests = 0;
    const syncResource = (name, sheetName, headers, type, processor, enrich) => {
      logEvent('GA4', `Extracting ${type}...`);
      const { rows, failed } = getGA4SubResources(properties, type, processor, enrich);
      failedRequests += failed;
      results[name] = rows.length;
      if (rows.length === 0 && failed > 0) {
        logWarning('GA4', `All data for ${sheetName} failed to load. Keeping the previous sheet.`);
        return;
      }
      writeDataToSheet(sheetName, headers, rows);
    };

    syncResource('dimensions', 'GA4_CUSTOM_DIMENSIONS', GA4_DIMENSIONS_HEADERS, ['customDimensions'], processGA4Dimension);
    syncResource('metrics', 'GA4_CUSTOM_METRICS', GA4_METRICS_HEADERS, ['customMetrics'], processGA4Metric);
    syncResource('streams', 'GA4_DATA_STREAMS', GA4_STREAMS_HEADERS, ['dataStreams'], processGA4Stream, enrichStreamsWithEnhancedMeasurement);
    syncResource('keyEvents', 'GA4_KEY_EVENTS', GA4_KEY_EVENTS_HEADERS, ['keyEvents'], processGA4KeyEvent);
    syncResource('links', 'GA4_LINKS', GA4_LINKS_HEADERS, ['googleAdsLinks', 'firebaseLinks', 'bigQueryLinks'], processGA4Link);
    syncResource('audiences', 'GA4_AUDIENCES', GA4_AUDIENCES_HEADERS, ['audiences'], processGA4Audience);
    syncResource('channelGroups', 'GA4_CHANNEL_GROUPS', GA4_CHANNEL_GROUPS_HEADERS, ['channelGroups'], processGA4ChannelGroup);
    syncResource('calculatedMetrics', 'GA4_CALCULATED_METRICS', GA4_CALCULATED_METRICS_HEADERS, ['calculatedMetrics'], processGA4CalculatedMetric);

    const totalElements = Object.values(results).reduce((sum, count) => sum + count, 0);
    const duration = Date.now() - startTime;
    logSyncEnd('GA4_Complete', totalElements, duration, 'SUCCESS');
    recordLastSync('GA4');

    return {
      records: totalElements,
      status: 'SUCCESS',
      duration: duration,
      details: { ...results, failedRequests: failedRequests }
    };

  } catch (error) {
    const duration = Date.now() - startTime;
    logSyncEnd('GA4_Complete', 0, duration, 'ERROR');
    logError('GA4', `Complete synchronization failed: ${error.message}`);

    if (error.message.includes('403') || error.message.includes('401')) {
      error.message += ' | SOLUTION: Verify that the "Google Analytics Admin API" is enabled in Google Cloud Console and that the script has OAuth2 permissions.';
    }

    return {
      records: 0, status: 'ERROR', duration: duration, error: error.message
    };
  }
}

// =================================================================
// API REQUESTS
// =================================================================

/**
 * Lists the accessible properties with their account, after applying the saved filter.
 * @returns {Array<{property: Object, account: Object}>}
 * @throws {Error} If the accounts, or the properties of every account, cannot be read.
 */
function getGA4AccountsAndProperties() {
  const { headers } = getAuthConfig('ga4');
  const filter = PropertiesService.getUserProperties().getProperty('ADDOCU_GA4_PROPERTIES_FILTER') || '';
  const targetIds = filter.split(',').map(p => p.trim().split('/').pop()).filter(Boolean);

  const [accounts] = fetchAllPages([{ url: `${GA4_API}/v1beta/accounts?pageSize=200`, key: 'accounts' }], headers, 'GA4-Accounts');
  if (accounts.error) throw new Error(accounts.error);
  if (accounts.items.length === 0) logWarning('GA4', 'No accessible GA4 accounts found.');

  // "ancestor" also returns subproperties; "parent" does not
  const perAccount = fetchAllPages(accounts.items.map(account => ({
    url: `${GA4_API}/v1beta/properties?filter=ancestor:${account.name}&pageSize=200`,
    key: 'properties'
  })), headers, 'GA4-Properties');

  const failures = perAccount.filter(result => result.error);
  if (failures.length > 0 && failures.length === perAccount.length) throw new Error(failures[0].error);

  const properties = perAccount
    .flatMap((result, i) => result.items.map(property => ({ property, account: accounts.items[i] })))
    .filter(({ property }) => targetIds.length === 0 || targetIds.includes(property.name.split('/').pop()));
  logEvent('GA4', `${properties.length} properties to audit${targetIds.length ? ` (filter: ${targetIds.join(', ')})` : ''}`);
  return properties;
}

const GA4_API = 'https://analyticsadmin.googleapis.com';

// key: name of the list field in the response, which can differ from the URL path.
// All of them can be read with the analytics.readonly scope.
const GA4_RESOURCES = {
  customDimensions: { version: 'v1beta', key: 'customDimensions' },
  customMetrics: { version: 'v1beta', key: 'customMetrics' },
  dataStreams: { version: 'v1beta', key: 'dataStreams' },
  keyEvents: { version: 'v1beta', key: 'keyEvents' },
  googleAdsLinks: { version: 'v1beta', key: 'googleAdsLinks' },
  firebaseLinks: { version: 'v1beta', key: 'firebaseLinks' },
  bigQueryLinks: { version: 'v1alpha', key: 'bigqueryLinks' },
  audiences: { version: 'v1alpha', key: 'audiences' },
  channelGroups: { version: 'v1alpha', key: 'channelGroups' },
  calculatedMetrics: { version: 'v1alpha', key: 'calculatedMetrics' }
};

/**
 * Reads one or more resource types from every property and converts them to rows.
 * @param {Array<{property: Object, account: Object}>} properties - Properties to read.
 * @param {string[]} types - Keys of GA4_RESOURCES.
 * @param {Function} processor - Converts (item, property, type) to a row.
 * @param {Function=} enrich - Adds data to the raw items before they are converted.
 * @returns {{rows: Object[], failed: number}} Rows and number of failed requests.
 */
function getGA4SubResources(properties, types, processor, enrich) {
  const targets = properties.flatMap(({ property }) => types.map(type => ({ property, type })));
  const jobs = targets.map(({ property, type }) => {
    const { version, key } = GA4_RESOURCES[type];
    return { url: `${GA4_API}/${version}/${property.name}/${type}?pageSize=200`, key: key };
  });
  const results = fetchAllPages(jobs, getAuthConfig('ga4').headers, 'GA4');
  const found = results.flatMap((result, i) => result.items.map(item => ({ item, ...targets[i] })));
  if (enrich) enrich(found.map(f => f.item));
  return {
    rows: found.map(({ item, property, type }) => processor(item, property, type)),
    failed: results.filter(result => result.error).length
  };
}

// =================================================================
// API RESOURCES TO SHEET ROWS
// =================================================================

function processGA4Property(property, account) {
  const propertyId = property.name.split('/').pop();
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': propertyId,
    'Property Path': property.name,
    'Account Name': account.displayName,
    'Account Path': account.name,
    'Currency Code': property.currencyCode || 'N/A',
    'Time Zone': property.timeZone || 'N/A',
    'Created Time': formatDate(property.createTime),
    'Update Time': formatDate(property.updateTime),
    'Industry Category': property.industryCategory || 'N/A',
    'Service Level': property.serviceLevel || 'STANDARD',
    'Analytics URL': `https://analytics.google.com/analytics/web/#/p${propertyId}`,
    'Streams URL': `https://analytics.google.com/analytics/web/#/a${account.name.split('/').pop()}p${propertyId}/admin/streams`,
    'Parent': property.parent || account.name,
    'Delete Time': formatDate(property.deleteTime),
    'Data Retention': property.dataRetentionSettings?.eventDataRetention || 'N/A',
    'Reset User Data': property.dataRetentionSettings?.resetUserDataOnNewActivity || false,
    'Notes': `Account: ${account.displayName} | Level: ${property.serviceLevel}`
  };
}

function processGA4Dimension(dimension, property) {
  return {
    'Property Name': property.displayName,
    'Property ID': property.name.split('/').pop(),
    'Display Name': dimension.displayName,
    'Parameter Name': dimension.parameterName,
    'Scope': dimension.scope,
    'Description': dimension.description || '',
    'Disallow Ads Personalization': dimension.disallowAdsPersonalization || false,
    'Archive Time': dimension.archiveTime ? 'Archived' : 'Active',
    'Property Created': formatDate(property.createTime),
    'Property Updated': formatDate(property.updateTime),
    'Notes': `${dimension.scope} | ${dimension.archiveTime ? 'Archived' : 'Active'}`
  };
}

function processGA4Metric(metric, property) {
  return {
    'Property Name': property.displayName,
    'Property ID': property.name.split('/').pop(),
    'Display Name': metric.displayName,
    'Parameter Name': metric.parameterName,
    'Measurement Unit': metric.measurementUnit,
    'Scope': metric.scope,
    'Description': metric.description || '',
    'Archive Time': metric.archiveTime ? 'Archived' : 'Active',
    'Property Created': formatDate(property.createTime),
    'Property Updated': formatDate(property.updateTime),
    'Notes': `${metric.measurementUnit} | ${metric.archiveTime ? 'Archived' : 'Active'}`
  };
}

function processGA4Stream(stream, property) {
  return {
    'Property Name': property.displayName,
    'Property ID': property.name.split('/').pop(),
    'Stream Name': stream.displayName,
    'Stream Type': stream.type,
    'Stream ID': stream.name.split('/').pop(),
    'Measurement ID / Package / Bundle': stream.webStreamData?.measurementId || stream.androidAppStreamData?.packageName || stream.iosAppStreamData?.bundleId || '',
    'Default URI': stream.webStreamData?.defaultUri || '',
    'Stream Created': formatDate(stream.createTime),
    'Stream Updated': formatDate(stream.updateTime),
    'Property Created': formatDate(property.createTime),
    'Property Updated': formatDate(property.updateTime),
    'Notes': `Type: ${stream.type} | Created: ${formatDate(stream.createTime)}`,
    ...describeEnhancedMeasurement(stream.enhancedMeasurement)
  };
}

/**
 * Adds dataRetentionSettings to each property. Left undefined if the request fails.
 */
function enrichPropertiesWithRetention(properties) {
  const jobs = properties.map(({ property }) => ({ url: `${GA4_API}/v1beta/${property.name}/dataRetentionSettings` }));
  fetchAllPages(jobs, getAuthConfig('ga4').headers, 'GA4-DataRetention').forEach((result, i) => {
    properties[i].property.dataRetentionSettings = result.items[0];
  });
}

/**
 * Adds the enhanced measurement settings to web streams. App streams do not have them.
 */
function enrichStreamsWithEnhancedMeasurement(streams) {
  const webStreams = streams.filter(stream => stream.type === 'WEB_DATA_STREAM');
  const jobs = webStreams.map(stream => ({ url: `${GA4_API}/v1alpha/${stream.name}/enhancedMeasurementSettings` }));
  fetchAllPages(jobs, getAuthConfig('ga4').headers, 'GA4-EnhancedMeasurement').forEach((result, i) => {
    webStreams[i].enhancedMeasurement = result.items[0];
  });
}

/**
 * Converts enhanced measurement settings to their two sheet columns.
 */
function describeEnhancedMeasurement(settings) {
  if (!settings) return { 'Enhanced Measurement': 'N/A', 'Enhanced Events': '' };
  const events = {
    scrollsEnabled: 'Scrolls', outboundClicksEnabled: 'Outbound clicks', siteSearchEnabled: 'Site search',
    videoEngagementEnabled: 'Video', fileDownloadsEnabled: 'File downloads',
    pageChangesEnabled: 'Page changes', formInteractionsEnabled: 'Forms'
  };
  return {
    'Enhanced Measurement': settings.streamEnabled ? 'On' : 'Off',
    'Enhanced Events': Object.keys(events).filter(field => settings[field]).map(field => events[field]).join(', ')
  };
}

function processGA4Link(link, property, type) {
  let linkType = 'Firebase';
  let details = 'Firebase project link';
  if (type === 'googleAdsLinks') {
    linkType = 'Google Ads';
    details = `Personalization: ${link.adsPersonalizationEnabled ? 'Yes' : 'No'}${link.canManageClients ? ' | MCC' : ''}`;
  } else if (type === 'bigQueryLinks') {
    linkType = 'BigQuery';
    const exports = [];
    if (link.dailyExportEnabled) exports.push('Daily');
    if (link.streamingExportEnabled) exports.push('Streaming');
    if (link.freshDailyExportEnabled) exports.push('Fresh Daily');
    details = `${exports.join(', ') || 'Disabled'}${link.datasetLocation ? ' | ' + link.datasetLocation : ''}`;
  }
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': property.name.split('/').pop(),
    'Link Type': linkType,
    'Target Resource': link.project || link.customerId || link.name || '',
    'Details': details,
    'Created Time': formatDate(link.createTime)
  };
}

function processGA4Audience(audience, property) {
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': property.name.split('/').pop(),
    'Audience Name': audience.displayName,
    'Audience ID': audience.name.split('/').pop(),
    'Description': audience.description,
    'Membership Days': audience.membershipDurationDays,
    'Ads Personalization': !!audience.adsPersonalizationEnabled,
    'Exclusion Duration': audience.exclusionDurationMode,
    'Trigger Event': audience.eventTrigger?.eventName,
    'Created Time': formatDate(audience.createTime)
  };
}

function processGA4ChannelGroup(group, property) {
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': property.name.split('/').pop(),
    'Group Name': group.displayName,
    'Group ID': group.name.split('/').pop(),
    'Description': group.description,
    'Primary': !!group.primary,
    'System Defined': !!group.systemDefined,
    'Channels': (group.groupingRule || []).map(rule => rule.displayName).join(', ')
  };
}

function processGA4CalculatedMetric(metric, property) {
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': property.name.split('/').pop(),
    'Display Name': metric.displayName,
    'Metric ID': metric.calculatedMetricId,
    'Formula': metric.formula,
    'Metric Unit': metric.metricUnit,
    'Description': metric.description,
    'Restricted Type': (metric.restrictedMetricType || []).join(', '),
    'Invalid Reference': !!metric.invalidMetricReference
  };
}

function processGA4KeyEvent(keyEvent, property) {
  const dv = keyEvent.defaultValue;
  const defaultVal = dv && dv.numericValue !== undefined
    ? `${dv.numericValue} ${dv.currencyCode || ''}`.trim()
    : '';
  return {
    'Property Name': property.displayName || 'Unnamed',
    'Property ID': property.name.split('/').pop(),
    'Event Name': keyEvent.eventName || '',
    'Custom': keyEvent.custom ? 'Yes' : 'No',
    'Counting Method': keyEvent.countingMethod || '',
    'Deletable': keyEvent.deletable ? 'Yes' : 'No',
    'Default Value': defaultVal,
    'Created Time': formatDate(keyEvent.createTime)
  };
}

// =================================================================
// SHEET OUTPUT
// =================================================================

/**
 * Replaces the content of a sheet. With no rows, only the headers are written.
 */
function writeDataToSheet(sheetName, headers, dataObjects) {
  if (!dataObjects || dataObjects.length === 0) {
    logWarning('GA4', `No data to write to sheet ${sheetName}.`);
    writeToSheet(sheetName, headers, [], true);
    return;
  }
  const dataAsArrays = dataObjects.map(obj => headers.map(header => obj[header] ?? ''));
  writeToSheet(sheetName, headers, dataAsArrays, true);
}
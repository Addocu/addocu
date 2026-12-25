/**
 * @fileoverview Data for the interactive HTML dashboard and the audit history.
 */

// Sheets written by each service audit
const SERVICE_SHEETS = {
  ga4: [
    'GA4_PROPERTIES', 'GA4_CUSTOM_DIMENSIONS', 'GA4_CUSTOM_METRICS', 'GA4_DATA_STREAMS', 'GA4_KEY_EVENTS',
    'GA4_LINKS', 'GA4_AUDIENCES', 'GA4_CHANNEL_GROUPS', 'GA4_CALCULATED_METRICS'
  ],
  gtm: ['GTM_TAGS', 'GTM_VARIABLES', 'GTM_TRIGGERS'],
  looker: ['LOOKER_STUDIO', 'LOOKER_DATA_SOURCES']
};

const ACTIVITY_HEADERS = ['Timestamp', 'GA4_Assets', 'GTM_Assets', 'Looker_Assets', 'Total_Assets', 'Containers', 'Audit_Duration_Seconds'];
const ACTIVITY_MAX_ROWS = 60;

// Names shown in the Tag Manager interface for the type codes of the API. Other codes are shown as they are.
const GTM_TAG_TYPE_NAMES = {
  googtag: 'Google tag',
  gaawc: 'Google tag',
  gaawe: 'GA4 event',
  awct: 'Google Ads conversion tracking',
  sp: 'Google Ads remarketing',
  gclidw: 'Conversion linker',
  flc: 'Floodlight counter',
  fls: 'Floodlight sales',
  baut: 'Microsoft Advertising UET',
  html: 'Custom HTML',
  img: 'Custom image'
};

/**
 * Number of data rows in a sheet, header excluded. 0 if the sheet does not exist.
 */
function countRows(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  return sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
}

/**
 * Number of audited elements across all the sheets of a service.
 */
function countServiceElements(ss, service) {
  return SERVICE_SHEETS[service].reduce((sum, sheetName) => sum + countRows(ss, sheetName), 0);
}

/**
 * Reads a sheet as an array of objects keyed by column header.
 */
function readSheetObjects(ss, sheetName) {
  if (countRows(ss, sheetName) === 0) return [];
  const [headers, ...rows] = ss.getSheetByName(sheetName).getDataRange().getValues();
  return rows.map(row => Object.fromEntries(headers.map((header, i) => [header, row[i]])));
}

/**
 * Counts how many times each value appears.
 * @returns {Object<string, number>} Count per value.
 */
function countValues(values) {
  return values.reduce((counts, value) => {
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

/**
 * Readable name of a GTM tag type. Types from custom templates start with cvt_.
 */
function describeTagType(type) {
  return GTM_TAG_TYPE_NAMES[type] || (/^cvt_/.test(type) ? 'Custom template' : type || 'Unknown');
}

/**
 * Builds the dashboard data from the audit sheets. Called when the dashboard opens and
 * from interactive_dashboard.html to refresh it.
 * @returns {Object} Dashboard data, or { error, message } on failure.
 */
function getHtmlDashboardData() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tags = readSheetObjects(ss, 'GTM_TAGS');
    const triggers = readSheetObjects(ss, 'GTM_TRIGGERS');
    const variables = readSheetObjects(ss, 'GTM_VARIABLES');
    const properties = readSheetObjects(ss, 'GA4_PROPERTIES');
    const streams = readSheetObjects(ss, 'GA4_DATA_STREAMS');
    const totals = {
      looker: countServiceElements(ss, 'looker'),
      ga4: countServiceElements(ss, 'ga4'),
      gtm: countServiceElements(ss, 'gtm')
    };
    const totalAssets = totals.looker + totals.ga4 + totals.gtm;

    const tagTypes = Object.entries(countValues(tags.map(row => describeTagType(row['Tag Type'])))).sort(([, a], [, b]) => b - a).slice(0, 6);
    const label = (row, name) => `${row[name]} (${row['Container Name']})`;

    return {
      kpis: {
        totalAssets: totalAssets,
        totalReports: countRows(ss, 'LOOKER_STUDIO'),
        totalProperties: properties.length,
        totalTags: tags.length,
        totalVariables: variables.length,
        totalTriggers: triggers.length,
        totalContainers: countContainers(tags)
      },
      quality: {
        orphanTriggers: triggers.filter(row => row['Usage Status'] === 'Unused').map(row => label(row, 'Trigger Name')),
        tagsWithoutTriggers: tags.filter(row => row['Firing Triggers'] === 'No triggers').map(row => label(row, 'Tag Name')),
        unusedVariables: variables.filter(row => row['Usage Status'] === 'Unused').map(row => label(row, 'Variable Name')),
        pausedTags: tags.filter(row => row['Status'] === 'Paused').map(row => label(row, 'Tag Name')),
        shortRetention: properties.filter(row => row['Data Retention'] === 'TWO_MONTHS').map(row => `${row['Property Name']} (${row['Property ID']})`),
        // Streams whose setting could not be read are not listed
        noEnhancedMeasurement: streams.filter(row => row['Stream Type'] === 'WEB_DATA_STREAM' && row['Enhanced Measurement'] === 'Off')
          .map(row => `${row['Stream Name']} (${row['Property Name']})`)
      },
      charts: {
        elementsByTool: {
          categories: ['Looker Studio', 'Google Analytics 4', 'Google Tag Manager'],
          series: [{ name: 'Assets', data: [totals.looker, totals.ga4, totals.gtm] }]
        },
        gtmTagBreakdown: { labels: tagTypes.map(([type]) => type), series: tagTypes.map(([, count]) => count) }
      },
      history: getActivityHistory(ss),
      lastAudit: { looker: getLastUpdate('LOOKER'), ga4: getLastUpdate('GA4'), gtm: getLastUpdate('GTM') },
      hasRealData: totalAssets > 0
    };

  } catch (error) {
    logError('DASHBOARD_HTML', `Error generating dashboard data: ${error.message}`);
    return { error: true, message: error.message };
  }
}

/**
 * Number of distinct containers in the GTM_TAGS rows. Containers without tags are not counted.
 */
function countContainers(tags) {
  return new Set(tags.map(row => String(row['Container ID']))).size;
}

/**
 * Audits every service. Called from interactive_dashboard.html.
 * @returns {Object} Result of executeCompleteAudit.
 */
function synchronizeAllManual() {
  return executeCompleteAudit(['ga4', 'gtm', 'looker']);
}

/**
 * Appends the current asset counts to ACTIVITY_HISTORY and drops rows over ACTIVITY_MAX_ROWS.
 * @param {number} durationMs - Audit duration in milliseconds.
 */
function recordActivitySnapshot(durationMs) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('ACTIVITY_HISTORY');
    if (!sheet) {
      sheet = ss.insertSheet('ACTIVITY_HISTORY');
      sheet.getRange(1, 1, 1, ACTIVITY_HEADERS.length).setValues([ACTIVITY_HEADERS]).setFontWeight('bold').setBackground('#E8F0FE');
    }

    const snapshot = {
      Timestamp: new Date(),
      GA4_Assets: countServiceElements(ss, 'ga4'),
      GTM_Assets: countServiceElements(ss, 'gtm'),
      Looker_Assets: countServiceElements(ss, 'looker'),
      Containers: countContainers(readSheetObjects(ss, 'GTM_TAGS')),
      Audit_Duration_Seconds: Math.round(durationMs / 1000)
    };
    snapshot.Total_Assets = snapshot.GA4_Assets + snapshot.GTM_Assets + snapshot.Looker_Assets;

    // Match the existing headers: sheets created by older versions have other columns
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, headers.length).setValues([headers.map(header => snapshot[header] ?? '')]);

    sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');

    const extraRows = sheet.getLastRow() - 1 - ACTIVITY_MAX_ROWS;
    if (extraRows > 0) sheet.deleteRows(2, extraRows);

  } catch (error) {
    logWarning('DASHBOARD_SYNC', `Error recording activity snapshot: ${error.message}`);
  }
}

/**
 * Returns the asset counts of past audits, oldest first. Dates are read as displayed,
 * because getValues() returns them shifted by the UTC offset of the spreadsheet.
 */
function getActivityHistory(ss) {
  const rows = readSheetObjects(ss, 'ACTIVITY_HISTORY');
  if (rows.length === 0) return [];
  const dates = ss.getSheetByName('ACTIVITY_HISTORY').getRange(2, 1, rows.length, 1).getDisplayValues();
  return rows.map((row, i) => ({
    date: dates[i][0],
    ga4: Number(row.GA4_Assets) || 0,
    gtm: Number(row.GTM_Assets) || 0,
    looker: Number(row.Looker_Assets) || 0
  }));
}

/**
 * @fileoverview Looker Studio audit. Lists reports and data sources with the user's OAuth token.
 * Asset fields: https://developers.google.com/data-studio/integrate/api/reference/types#Asset
 */

const LOOKER_ASSET_HEADERS = [
  'Name', 'Asset ID', 'Asset Type', 'Owner Email', 'Creator', 'Description',
  'Folder', 'Workspace', 'Creation Date', 'Modification Date', 'Last Access',
  'Last Viewed By Me', 'Status', 'URL'
];

const LOOKER_ASSET_TYPES = [
  { type: 'REPORT', sheetName: 'LOOKER_STUDIO', path: 'reporting', result: 'reports' },
  { type: 'DATA_SOURCE', sheetName: 'LOOKER_DATA_SOURCES', path: 'datasources', result: 'dataSources' }
];

/**
 * Audits Looker Studio and shows the result in an alert.
 */
function syncLookerStudioWithUI() {
  const result = syncLookerStudioCore();
  const ui = SpreadsheetApp.getUi();
  if (result.status === 'SUCCESS') {
    ui.alert(
      'Looker Studio audit complete',
      `Reports: ${result.details.reports}\nData sources: ${result.details.dataSources}\n\nTime: ${Math.round(result.duration / 1000)}s`,
      ui.ButtonSet.OK
    );
  } else {
    ui.alert(
      'The Looker Studio audit did not finish',
      `${result.error}\n\nThe LOGS sheet has the details.`,
      ui.ButtonSet.OK
    );
  }
}

/**
 * Audits the reports and data sources the user can access.
 * @returns {Object} status, records and duration in ms, plus details or error.
 */
function syncLookerStudioCore() {
  const startTime = Date.now();
  const serviceName = 'lookerStudio';

  try {
    const auth = getAuthConfig(serviceName);
    logSyncStart(serviceName, auth.authUser);

    // The API accepts one asset type per search
    const results = fetchAllPages(LOOKER_ASSET_TYPES.map(({ type }) => ({
      url: `https://datastudio.googleapis.com/v1/assets:search?assetTypes=${type}&pageSize=100`,
      key: 'assets'
    })), auth.headers, 'LookerStudio');
    const failed = results.find(result => result.error);
    if (failed) throw new Error(failed.error);

    const details = {};
    LOOKER_ASSET_TYPES.forEach(({ sheetName, path, result }, i) => {
      const assets = results[i].items.map(asset => processLookerAsset(asset, path));
      writeToSheet(sheetName, LOOKER_ASSET_HEADERS, assets.map(asset => LOOKER_ASSET_HEADERS.map(header => asset[header] ?? '')), true);
      details[result] = assets.length;
    });

    const records = details.reports + details.dataSources;
    const duration = Date.now() - startTime;
    logSyncEnd(serviceName, records, duration, 'SUCCESS');
    recordLastSync('LOOKER');
    return { records: records, status: 'SUCCESS', duration: duration, details: details };

  } catch (error) {
    const duration = Date.now() - startTime;
    logSyncEnd(serviceName, 0, duration, 'ERROR');
    logError('LOOKER', `Synchronization failed: ${error.message}`);
    return { records: 0, status: 'ERROR', duration: duration, error: error.message };
  }
}

/**
 * Converts an asset to a sheet row.
 * @param {Object} asset - Asset resource.
 * @param {string} path - Looker Studio URL segment: 'reporting' or 'datasources'.
 */
function processLookerAsset(asset, path) {
  const id = (asset.name || '').split('/').pop();
  return {
    'Name': asset.title || 'Untitled',
    'Asset ID': id,
    'Asset Type': asset.assetType,
    'Owner Email': asset.owner,
    'Creator': asset.creator,
    'Description': asset.description,
    'Folder': asset.folder,
    'Workspace': asset.workspace,
    'Creation Date': formatDate(asset.createTime),
    'Modification Date': formatDate(asset.updateTime),
    'Last Access': formatDate(asset.lastAccessTime),
    'Last Viewed By Me': formatDate(asset.lastViewByMeTime),
    'Status': asset.trashed ? 'TRASHED' : 'ACTIVE',
    'URL': id ? `https://lookerstudio.google.com/${path}/${id}` : ''
  };
}

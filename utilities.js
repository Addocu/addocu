/**
 * @fileoverview Shared configuration, authentication, HTTP, formatting and sheet helpers.
 */

// =================================================================
// CONFIGURATION
// =================================================================

const ADDOCU_CONFIG = {
  services: {
    available: ['ga4', 'gtm', 'looker', 'lookerStudio']
  },
  apis: {
    ga4: {
      name: 'Google Analytics 4 Admin API',
      baseUrl: 'https://analyticsadmin.googleapis.com/v1beta',
      testEndpoint: '/accounts'
    },
    gtm: {
      name: 'Google Tag Manager API',
      baseUrl: 'https://tagmanager.googleapis.com/tagmanager/v2',
      testEndpoint: '/accounts'
    },
    looker: {
      name: 'Looker Studio API',
      baseUrl: 'https://datastudio.googleapis.com/v1',
      testEndpoint: '/assets:search?assetTypes=REPORT&pageSize=1'
    },
    lookerStudio: {
      name: 'Looker Studio API',
      baseUrl: 'https://datastudio.googleapis.com/v1',
      testEndpoint: '/assets:search?assetTypes=REPORT&pageSize=1'
    }
  },
  limits: {
    maxRetries: 3,
    retryDelay: 1000
  }
};

// =================================================================
// AUTHENTICATION AND FILTERS
// =================================================================

/**
 * Builds the request headers for a service.
 * @param {string} serviceName - 'ga4', 'gtm', 'looker' or 'lookerStudio'.
 * @returns {Object} Headers and user data.
 * @throws {Error} If the service is unknown or there is no OAuth token.
 */
function getAuthConfig(serviceName) {
  try {
    if (!ADDOCU_CONFIG.apis[serviceName]) {
      throw new Error(`Unsupported service: ${serviceName}`);
    }
    const oauthToken = ScriptApp.getOAuthToken();
    if (!oauthToken) {
      throw new Error(`OAuth2 token required for ${serviceName}. Authorize the script first.`);
    }
    return {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${oauthToken}` },
      authUser: getUserEmailSafe()
    };
  } catch (error) {
    logError('AUTH', `Authentication error for ${serviceName}: ${error.message}`);
    throw error;
  }
}

/**
 * Reads the saved GTM container filter.
 * @returns {string[]} Public or numeric container IDs. Empty means all containers.
 */
function getTargetContainersFromConfig() {
  try {
    const userProperties = PropertiesService.getUserProperties();
    const value = userProperties.getProperty('ADDOCU_GTM_FILTER');

    if (!value || value.trim() === '') {
      logEvent('GTM', 'No container filter defined. All accessible containers will be audited.');
      return [];
    }
    
    const containers = value.split(',')
      .map(id => id.trim())
      .filter(id => id.length > 0)
      .filter(id => id.startsWith('GTM-') || /^[0-9]+$/.test(id));
      
    logEvent('GTM', `Container filter configured: ${containers.join(', ')}`);
    return containers;
  } catch (e) {
    if (e.message.includes('PERMISSION_DENIED')) {
      console.warn('UTILS: UserProperties not accessible for GTM filters, using default configuration');
      logEvent('GTM', 'UserProperties not accessible. All accessible containers will be audited.');
      return [];
    }
    throw e;
  }
}

// =================================================================
// HTTP
// =================================================================

/**
 * Sends a request, retrying network failures, rate limits and server errors.
 * @param {string} url - Request URL.
 * @param {Object=} options - UrlFetchApp options.
 * @param {string=} serviceName - Name shown in the logs.
 * @param {number=} maxRetries - Maximum number of retries.
 * @returns {Object} Parsed JSON body.
 */
function fetchWithRetry(url, options = {}, serviceName = 'API', maxRetries = ADDOCU_CONFIG.limits.maxRetries) {
  const requestOptions = { method: 'GET', muteHttpExceptions: true, ...options };
  const delay = ADDOCU_CONFIG.limits.retryDelay;
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    logEvent('HTTP', `${serviceName}: Request ${attempt}/${maxRetries} to ${getUrlForLogging(url)}`);
    let waitTime = attempt * delay;
    let response = null;
    try {
      response = UrlFetchApp.fetch(url, requestOptions);
    } catch (e) {
      lastError = e; // Network failure, worth a retry
    }

    if (response) {
      const statusCode = response.getResponseCode();
      try {
        return parseApiResponse(response);
      } catch (e) {
        lastError = e;
      }
      // Other client errors would fail again
      if (statusCode !== 429 && statusCode < 500) break;
      if (statusCode === 429) waitTime = Math.pow(2, attempt) * delay;
    }

    if (attempt < maxRetries) {
      logWarning('HTTP', `${serviceName}: ${lastError.message}. Retrying in ${waitTime / 1000}s`);
      Utilities.sleep(waitTime);
    }
  }

  logError('HTTP', `${serviceName}: ${lastError.message}`);
  throw new Error(`Failure in ${serviceName}: ${lastError.message}`);
}

/**
 * Parses a successful response.
 * @returns {Object} JSON body.
 * @throws {Error} With the message sent by the API, if the request failed.
 */
function parseApiResponse(response) {
  const statusCode = response.getResponseCode();
  const text = response.getContentText().trim();
  if (text.startsWith('<')) {
    throw new Error(`API error ${statusCode}: Received HTML instead of JSON. Check API permissions and that it's enabled in Google Cloud Console.`);
  }
  if (statusCode >= 200 && statusCode < 300) {
    return text ? JSON.parse(text) : {};
  }
  let detail = text.substring(0, 200);
  try {
    detail = JSON.parse(text).error.message || detail;
  } catch (e) {
    // Not a JSON error body: keep the raw text
  }
  throw new Error(`API error ${statusCode}: ${detail}`);
}

/**
 * Sends GET requests in parallel batches and follows nextPageToken for each one.
 * A failed job returns its error instead of throwing.
 * @param {Array<{url: string, key: (string|undefined)}>} jobs - key is the list field in the body; omit it for single resources.
 * @param {Object} headers - Request headers.
 * @param {string} serviceName - Name shown in the logs.
 * @param {number=} batchSize - Requests sent in parallel.
 * @returns {Array<{items: Array, error: (string|undefined)}>} One result per job, in the same order.
 */
function fetchAllPages(jobs, headers, serviceName, batchSize = 5) {
  const options = { method: 'GET', headers: headers, muteHttpExceptions: true };
  const results = jobs.map(() => ({ items: [], error: null }));
  const queue = jobs.map((job, index) => ({ index: index, url: job.url }));

  while (queue.length > 0) {
    const batch = queue.splice(0, batchSize);
    let responses = null;
    try {
      responses = UrlFetchApp.fetchAll(batch.map(request => ({ url: request.url, ...options })));
    } catch (e) {
      logWarning('HTTP', `${serviceName}: Batch failed, falling back to single requests: ${e.message}`);
    }

    batch.forEach((request, i) => {
      const job = jobs[request.index];
      const result = results[request.index];
      try {
        const code = responses ? responses[i].getResponseCode() : 0;
        const retry = code === 0 || code === 429 || code >= 500;
        const body = retry ? fetchWithRetry(request.url, options, serviceName) : parseApiResponse(responses[i]);
        result.items.push(...(job.key ? body[job.key] || [] : [body]));
        if (job.key && body.nextPageToken) {
          const separator = job.url.includes('?') ? '&' : '?';
          queue.push({ index: request.index, url: `${job.url}${separator}pageToken=${encodeURIComponent(body.nextPageToken)}` });
        }
      } catch (e) {
        result.error = e.message;
        logWarning('HTTP', `${serviceName}: ${getUrlForLogging(job.url)}: ${e.message}`);
      }
    });
  }
  return results;
}

/**
 * Hides the key parameter of a URL and shortens it for the logs.
 * @param {string} url - Original URL.
 * @returns {string} URL that is safe to log.
 */
function getUrlForLogging(url) {
  try {
    let sanitizedUrl = url;
    
    const keyPattern = /([?&])key=([^&]*)/g;
    sanitizedUrl = sanitizedUrl.replace(keyPattern, '$1key=AIza***HIDDEN***');
    
    return sanitizedUrl.length > 100 ? sanitizedUrl.substring(0, 100) + '...' : sanitizedUrl;
    
  } catch (e) {
    return url.substring(0, 100) + (url.length > 100 ? '...' : '');
  }
}

// =================================================================
// FORMATTING
// =================================================================

let sheetTimeZone = null;

/**
 * Formats a date in the spreadsheet time zone.
 * @param {string|Date} dateInput - Date, ISO string or epoch milliseconds as a string.
 * @returns {string} Formatted date, or an empty string if there is none.
 */
function formatDate(dateInput) {
  if (!dateInput) return '';
  // GTM fingerprints are epoch milliseconds sent as strings
  const date = new Date(/^\d+$/.test(dateInput) ? Number(dateInput) : dateInput);
  if (isNaN(date.getTime())) return String(dateInput);
  sheetTimeZone = sheetTimeZone || SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  // Sheets parses ISO order as a date in every locale
  return Utilities.formatDate(date, sheetTimeZone, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * Converts a value to text that is safe to write in a cell.
 * @param {*} value - Value to convert.
 * @returns {string} Cell text.
 */
function formatCellValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = value.toString().slice(0, 49999); // Sheets rejects cells over 50,000 characters
  // Audited names come from third parties and must never run as formulas
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

// =================================================================
// SHEET OUTPUT
// =================================================================

/**
 * Writes headers and rows to a sheet, creating it if needed.
 * @param {string} sheetName - Sheet name.
 * @param {string[]} headers - Column names.
 * @param {Array[]} data - Rows.
 * @param {boolean=} clearFirst - Whether to clear the sheet first.
 */
function writeToSheet(sheetName, headers, data, clearFirst = true) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = spreadsheet.getSheetByName(sheetName);
    
    if (!sheet) {
      sheet = spreadsheet.insertSheet(sheetName);
      logEvent('SHEET', `Sheet "${sheetName}" created.`);
    }
    
    if (clearFirst) {
      sheet.clear();
    }
    
    if (headers && headers.length > 0) {
      const headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setValues([headers]);
      
      headerRange
        .setFontWeight('bold')
        .setBackground('#4285F4')
        .setFontColor('white')
        .setBorder(true, true, true, true, true, true);
        
      sheet.setFrozenRows(1);
    }
    
    if (data && data.length > 0 && data[0].length > 0) {
      const startRow = clearFirst ? 2 : sheet.getLastRow() + 1;
      const numRows = data.length;
      const numColumns = data[0].length;
      
      const cleanData = data.map(row => 
        row.map(cell => formatCellValue(cell))
      );
      
      const missingRows = startRow + numRows - 1 - sheet.getMaxRows();
      if (missingRows > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missingRows);
      
      const dataRange = sheet.getRange(startRow, 1, numRows, numColumns);
      dataRange.setValues(cleanData);
      
      dataRange.setBackgrounds(cleanData.map((row, i) => row.map(() => (i % 2 === 1 ? '#F8F9FA' : null))));
      
      sheet.autoResizeColumns(1, numColumns);
      
      dataRange.setBorder(true, true, true, true, true, true);
    }
    
    logEvent('SHEET', `${data ? data.length : 0} records written to "${sheetName}".`);
    
  } catch (error) {
    logError('SHEET', `Error writing to "${sheetName}": ${error.message}`);
    throw new Error(`Could not write to sheet "${sheetName}": ${error.message}`);
  }
}

// =================================================================
// SERVICE VALIDATION
// =================================================================

/**
 * Sends a test request to a service API.
 * @param {string} serviceName - 'ga4', 'gtm' or 'looker'.
 * @returns {Object} Status, account and message.
 */
function validateService(serviceName) {
  const service = ADDOCU_CONFIG.apis[serviceName]?.name || serviceName;
  try {
    const auth = getAuthConfig(serviceName);
    const apiConfig = ADDOCU_CONFIG.apis[serviceName];
    const response = UrlFetchApp.fetch(apiConfig.baseUrl + apiConfig.testEndpoint, {
      headers: auth.headers,
      muteHttpExceptions: true
    });
    const statusCode = response.getResponseCode();
    const result = { service: service, account: 'N/A', user: auth.authUser, timestamp: new Date() };

    if (statusCode === 200) {
      const data = JSON.parse(response.getContentText());
      const accounts = data.accounts || data.account;
      return {
        ...result,
        status: 'OK',
        account: accounts ? `Connected, ${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}` : 'Connected',
        message: 'Connected successfully'
      };
    }
    const known = {
      401: ['AUTH_ERROR', 'OAuth2 authentication error. The script needs authorization.'],
      403: ['PERMISSION_ERROR', 'No OAuth2 permissions. Verify that the API is enabled and the script is authorized.'],
      404: ['API_NOT_FOUND', 'API not found. Verify that it\'s enabled in Google Cloud Console.']
    };
    const [status, message] = known[statusCode] || [`HTTP_${statusCode}`, `HTTP error ${statusCode}`];
    return { ...result, status: status, message: message };
  } catch (error) {
    logError('VALIDATION', `Error validating ${serviceName}: ${error.message}`);
    return { service: service, account: 'N/A', status: 'EXCEPTION', user: getUserEmailSafe(), timestamp: new Date(), message: error.message };
  }
}


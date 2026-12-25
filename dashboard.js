/**
 * @fileoverview Stores and reads the last successful sync of each service.
 */

/**
 * Saves the current time as the last successful sync.
 * @param {string} service - 'GA4', 'GTM' or 'LOOKER'.
 */
function recordLastSync(service) {
  PropertiesService.getUserProperties().setProperty(`ADDOCU_LAST_SYNC_${service}`, Date.now().toString());
}

/**
 * @param {string} service - 'GA4', 'GTM' or 'LOOKER'.
 * @returns {string} Formatted date, 'Never', or 'Error' if it cannot be read.
 */
function getLastUpdate(service) {
  try {
    const userProperties = PropertiesService.getUserProperties();
    const timestamp = userProperties.getProperty(`ADDOCU_LAST_SYNC_${service}`);
    
    if (timestamp) {
      return formatDate(timestamp);
    }
    
    return 'Never';
  } catch (e) {
    return 'Error';
  }
}
/**
 * @fileoverview Buffered logging to the LOGS sheet. Entries can hold user data, so they are not
 * written to the console, which the developer can read in Cloud Logging.
 */

// Entries are buffered and written to the sheet in a single call by flush().
const Logger = {
  buffer: [],
  log: function(level, module, message, details = '') {
    this.buffer.push([new Date(), level, module, message, details]);
  },
  flush: function() {
    if (this.buffer.length === 0) return;
    
    try {
      const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
      let sheet = spreadsheet.getSheetByName("LOGS");
      if (!sheet) {
        sheet = spreadsheet.insertSheet("LOGS");
        sheet.getRange(1, 1, 1, 5).setValues([['Timestamp', 'Level', 'Module', 'Message', 'Details']]).setFontWeight('bold');
      }
      
      sheet.getRange(sheet.getLastRow() + 1, 1, this.buffer.length, this.buffer[0].length)
           .setValues(this.buffer);
      
      this.buffer = [];
      
    } catch (error) {
      console.error(`CRITICAL: Failed to flush logs to sheet. Error: ${error.message}`);
    }
  }
};

function logEvent(module, message, details) { Logger.log('INFO', module, message, details); }
function logError(module, message, details) { Logger.log('ERROR', module, message, details); }
function logWarning(module, message, details) { Logger.log('WARNING', module, message, details); }
function logSyncStart(service, account) { Logger.log('INFO', 'SYNC', `Starting synchronization: ${service}`, `Account: ${account}`); }
function logSyncEnd(service, recordCount, duration, status) {
  const details = `${recordCount} records, ${Math.round(duration/1000)}s, ${status}`;
  const level = status === 'SUCCESS' ? 'INFO' : 'ERROR';
  Logger.log(level, 'SYNC', `Synchronization completed: ${service}`, details);
}

/**
 * Writes the buffered entries to the LOGS sheet.
 */
function flushLogs() {
  Logger.flush();
}

/**
 * Deletes the LOGS entries older than the given number of days.
 * @param {number=} daysToKeep - Days to keep.
 */
function cleanupLogs(daysToKeep = 30) {
  flushLogs();
  logEvent('LOGS', `Starting cleanup of logs older than ${daysToKeep} days.`);

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("LOGS");

    if (!sheet || sheet.getLastRow() < 2) {
      logWarning('LOGS', 'No logs to clean up.');
      flushLogs();
      return;
    }
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
    
    const data = sheet.getDataRange().getValues();
    const headers = data.shift();
    
    const firstRowToKeepIndex = data.findIndex(row => new Date(row[0]) > cutoffDate);

    if (firstRowToKeepIndex > 0) {
      sheet.deleteRows(2, firstRowToKeepIndex);
      logEvent('LOGS', `${firstRowToKeepIndex} old log entries have been deleted.`);
    
    } else if (firstRowToKeepIndex === -1 && data.length > 0) {
      sheet.getRange(2, 1, data.length, headers.length).clearContent();
      logEvent('LOGS', `All ${data.length} old logs have been deleted.`);
    
    } else {
      logEvent('LOGS', 'No logs old enough to delete were found.');
    }

  } catch (error) {
    logError('LOGS', `Log cleanup operation failed: ${error.message}`);
  }
  
  flushLogs();
}

/**
 * Asks how many days of logs to keep and deletes the older ones.
 */
function cleanupLogsUI() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Delete old logs',
    'How many days of logs do you want to keep? Older rows are deleted from the LOGS sheet.',
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() === ui.Button.OK) {
    const days = parseInt(response.getResponseText());
    if (isNaN(days) || days <= 0) {
      ui.alert('Nothing was deleted', 'Enter a number of days greater than 0, for example 30.', ui.ButtonSet.OK);
      return;
    }
    
    cleanupLogs(days);
    
    flushLogs(); 
    
    ui.alert('Old logs deleted', `The LOGS sheet keeps the last ${days} days.`, ui.ButtonSet.OK);
  }
}
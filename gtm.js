/**
 * @fileoverview Google Tag Manager audit. Reads the Tag Manager API and writes the GTM_* sheets.
 */

// =================================================================
// SHEET HEADERS
// =================================================================

const GTM_TAGS_HEADERS = [
  'Container Name', 'Container ID', 'Workspace', 'Tag Name', 'Tag ID', 'Tag Type', 'Status',
  'Consent Status', 'Consent Types',
  'Firing Triggers', 'Blocking Triggers', 'Firing Count', 'Blocking Count',
  'Key Parameters', 'Priority', 'Firing Option', 'Last Modified', 'Tag URL', 'Notes', 'Observations'
];

const GTM_VARIABLES_HEADERS = [
  'Container Name', 'Container ID', 'Workspace', 'Variable Name', 'Variable ID', 'Variable Type',
  'Usage Status', 'Usage Count',
  'Key Parameters', 'Format Value', 'Disabling Triggers', 'Enabling Triggers', 'Last Modified', 'Notes', 'Observations'
];

const GTM_TRIGGERS_HEADERS = [
  'Container Name', 'Container ID', 'Workspace', 'Trigger Name', 'Trigger ID', 'Trigger Type',
  'Filters Summary', 'Wait for Tags', 'Check Validation', 'Wait Timeout', 'Event Names',
  'Last Modified', 'Notes', 'Observations',
  'Usage Status'
];

// =================================================================
// MENU ACTION
// =================================================================

/**
 * Audits GTM and shows the result in an alert.
 */
function syncGTMWithUI() {
  const result = syncGTMCore();
  const ui = SpreadsheetApp.getUi();
  
  if (result.status === 'SUCCESS') {
    const details = result.details;
    const message = `Containers found: ${details.containersFound}\n` +
      `Containers processed: ${details.containersProcessed}\n\n` +
      `Tags: ${details.tags}\n` +
      `Variables: ${details.variables}\n` +
      `Triggers: ${details.triggers}\n\n` +
      (details.errors.length ? `${details.errors.length} containers or accounts failed and their rows are missing. The LOGS sheet has the details.\n\n` : '') +
      `Total: ${result.records} elements\n` +
      `Time: ${Math.round(result.duration / 1000)}s`;
    ui.alert('GTM audit complete', message, ui.ButtonSet.OK);
  } else {
    ui.alert('The GTM audit did not finish',
      `${result.error}\n\nThe LOGS sheet has the details.`,
      ui.ButtonSet.OK
    );
  }
}

// =================================================================
// SYNCHRONIZATION
// =================================================================

/**
 * Audits every accessible GTM container, or only those in the saved filter.
 * @returns {Object} status, records and duration in ms, plus details or error.
 */
function syncGTMCore() {
  const startTime = Date.now();
  const results = { containersFound: 0, containersProcessed: 0, tags: 0, variables: 0, triggers: 0, errors: [] };

  try {
    logSyncStart('GTM_Sync', getAuthConfig('gtm').authUser);

    const allContainers = getAllGTMContainers(results.errors);
    results.containersFound = allContainers.length;

    // The filter accepts public IDs (GTM-XXXX) and numeric container IDs
    const targetContainers = getTargetContainersFromConfig();
    const containersToProcess = targetContainers.length > 0
      ? allContainers.filter(c => targetContainers.includes(c.publicId) || targetContainers.includes(String(c.containerId)))
      : allContainers;
    logEvent('GTM', `Containers to process: ${containersToProcess.length} of ${allContainers.length}`);

    const aggregatedData = collectDataFromContainers(containersToProcess, results);
    results.tags = aggregatedData.tags.length;
    results.variables = aggregatedData.variables.length;
    results.triggers = aggregatedData.triggers.length;
    const totalElements = results.tags + results.variables + results.triggers;

    // Fail before writing, so that the sheets keep their previous data
    if (totalElements === 0 && results.errors.length > 0) throw new Error(results.errors[0]);
    writeAggregatedGTMData(aggregatedData);

    const duration = Date.now() - startTime;
    logSyncEnd('GTM_Sync', totalElements, duration, 'SUCCESS');
    recordLastSync('GTM');
    return { status: 'SUCCESS', records: totalElements, duration: duration, details: results };

  } catch (error) {
    const duration = Date.now() - startTime;
    logSyncEnd('GTM_Sync', 0, duration, 'ERROR');
    logError('GTM', `Synchronization error: ${error.message}`, error.stack);
    return { status: 'ERROR', records: 0, duration: duration, error: error.message };
  }
}

// =================================================================
// CONTAINERS AND WORKSPACES
// =================================================================

const GTM_API = 'https://tagmanager.googleapis.com/tagmanager/v2';

/**
 * Lists the containers of every accessible account.
 * @param {string[]} errors - Receives one message per account that cannot be read.
 * @returns {Object[]} Container resources.
 * @throws {Error} If the account list cannot be read.
 */
function getAllGTMContainers(errors) {
  const { headers } = getAuthConfig('gtm');
  const [accounts] = fetchAllPages([{ url: `${GTM_API}/accounts`, key: 'account' }], headers, 'GTM-Accounts');
  if (accounts.error) throw new Error(`Could not get GTM accounts: ${accounts.error}`);
  if (accounts.items.length === 0) logWarning('GTM', 'No accessible GTM accounts found');

  const perAccount = fetchAllPages(accounts.items.map(account => ({
    url: `${GTM_API}/accounts/${account.accountId}/containers`,
    key: 'container'
  })), headers, 'GTM-Containers');
  return perAccount.flatMap((result, i) => {
    if (result.error) errors.push(`${accounts.items[i].name}: ${result.error}`);
    return result.items;
  });
}

/**
 * Selects the workspaces to audit: those matching the saved filter, otherwise the default one.
 * @param {Object} container - Container resource.
 * @returns {Object[]} Workspace resources, at least one.
 * @throws {Error} If the workspaces cannot be read.
 */
function getGTMWorkspaces(container) {
  try {
    let workspaceFilters = '';
    try {
      const userProperties = PropertiesService.getUserProperties();
      workspaceFilters = userProperties.getProperty('ADDOCU_GTM_WORKSPACES_FILTER') || '';
    } catch (permissionError) {
      if (permissionError.message.includes('PERMISSION_DENIED')) {
        console.warn('GTM: UserProperties not accessible, using default configuration');
        workspaceFilters = '';
      } else {
        throw permissionError;
      }
    }
    
    const targetWorkspaces = workspaceFilters ? 
      workspaceFilters.split(',').map(w => w.trim()).filter(w => w.length > 0) : [];
    
    const [result] = fetchAllPages([{
      url: `${GTM_API}/accounts/${container.accountId}/containers/${container.containerId}/workspaces`,
      key: 'workspace'
    }], getAuthConfig('gtm').headers, 'GTM-Workspaces');
    if (result.error) throw new Error(result.error);
    const available = result.items;
    if (available.length === 0) {
      throw new Error(`No workspaces found for ${container.name}`);
    }

    let selectedWorkspaces = [];
    
    if (targetWorkspaces.length > 0) {
      logEvent('GTM', `Applying workspace filter for ${container.name}: ${targetWorkspaces.join(', ')}`);
      
      selectedWorkspaces = available.filter(ws => {
        return targetWorkspaces.some(filter => 
          ws.name.toLowerCase().includes(filter.toLowerCase()) ||
          filter.toLowerCase().includes(ws.name.toLowerCase())
        );
      });
      
      if (selectedWorkspaces.length === 0) {
        logWarning('GTM', `No workspaces match the filter in ${container.name}. Using Default Workspace.`);
        const defaultWorkspace = available.find(ws => 
          ws.name === 'Default Workspace' || ws.name.toLowerCase().includes('default')
        ) || available[0];
        selectedWorkspaces = [defaultWorkspace];
      }
    } else {
      const defaultWorkspace = available.find(ws => 
        ws.name === 'Default Workspace' || ws.name.toLowerCase().includes('default')
      );
      
      if (defaultWorkspace) {
        selectedWorkspaces = [defaultWorkspace];
      } else {
        selectedWorkspaces = [available[0]];
        logWarning('GTM', `No 'Default Workspace' found in ${container.name}, using: ${available[0].name}`);
      }
    }

    logEvent('GTM', `Workspaces selected in ${container.name}: ${selectedWorkspaces.map(w => w.name).join(', ')}`);
    return selectedWorkspaces;
    
  } catch (error) {
    logError('GTM', `Error getting workspaces for ${container.name}: ${error.message}`);
    throw error;
  }
}

// =================================================================
// TAGS, VARIABLES AND TRIGGERS
// =================================================================

/**
 * Reads all the containers. A failed container is recorded and skipped.
 * @param {Object[]} containers - Container resources.
 * @param {Object} results - Updated with containersProcessed and errors.
 * @returns {{tags: Object[], variables: Object[], triggers: Object[]}} Sheet rows.
 */
function collectDataFromContainers(containers, results) {
  const data = { tags: [], variables: [], triggers: [] };

  for (const container of containers) {
    try {
      // Rows are added once every workspace is read, so a failed container leaves none
      const workspaces = getGTMWorkspaces(container).map(workspace => {
        const resources = getWorkspaceResources(workspace, container);
        logEvent('GTM', `${container.name}/${workspace.name}: ${resources.tags.length} tags, ${resources.variables.length} variables, ${resources.triggers.length} triggers`);
        return resources;
      });
      for (const resources of workspaces) {
        data.tags.push(...resources.tags);
        data.variables.push(...resources.variables);
        data.triggers.push(...resources.triggers);
      }
      results.containersProcessed++;
    } catch (error) {
      results.errors.push(`${container.name}: ${error.message}`);
      logError('GTM', `Error processing container ${container.name}: ${error.message}`);
    }
  }
  return data;
}

/**
 * Reads the tags, variables and triggers of a workspace.
 * @returns {{tags: Object[], variables: Object[], triggers: Object[]}} Sheet rows.
 * @throws {Error} If any of the three lists fails, since usage could not be calculated.
 */
function getWorkspaceResources(workspace, container) {
  const [tags, variables, triggers] = fetchAllPages(['tag', 'variable', 'trigger'].map(key => ({
    url: `${GTM_API}/${workspace.path}/${key}s`,
    key: key
  })), getAuthConfig('gtm').headers, 'GTM');
  const failed = [tags, variables, triggers].find(result => result.error);
  if (failed) throw new Error(failed.error);

  const usageCounts = countGTMVariableUsage(tags.items, triggers.items, variables.items);

  // Setup and teardown tags fire with another tag, so they need no trigger of their own
  const sequencedTags = new Set(tags.items.flatMap(t => [...(t.setupTag || []), ...(t.teardownTag || [])]).map(ref => ref.tagName));
  const usedTriggers = findUsedTriggerIds(tags.items, triggers.items);

  return {
    tags: tags.items.map(t => processGTMTag(t, container, workspace, sequencedTags)),
    variables: variables.items.map(v => processGTMVariable(v, container, workspace, usageCounts)),
    triggers: triggers.items.map(tr => processGTMTrigger(tr, container, workspace, usedTriggers))
  };
}

/**
 * Returns the IDs of the triggers referenced by a tag or by a trigger group.
 * @returns {Set<string>}
 */
function findUsedTriggerIds(rawTags, rawTriggers) {
  const used = new Set(rawTags.flatMap(t => [...(t.firingTriggerId || []), ...(t.blockingTriggerId || [])]));
  rawTriggers.forEach(tr => (tr.parameter || []).forEach(p => (p.list || []).forEach(item => {
    if (item.type === 'triggerReference') used.add(item.value);
  })));
  return used;
}

/**
 * Counts the {{Variable}} references in tags, triggers and other variables.
 * A variable that references itself is not counted.
 * @returns {Object<string, number>} References by variable name.
 */
function countGTMVariableUsage(rawTags, rawTriggers, rawVariables) {
  const counts = {};
  const addRefs = (obj, skipName) => {
    const text = JSON.stringify(obj);
    const re = /\{\{([^}]+)\}\}/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      const name = match[1];
      if (name !== skipName) {
        counts[name] = (counts[name] || 0) + 1;
      }
    }
  };
  for (const t of rawTags) addRefs(t, null);
  for (const tr of rawTriggers) addRefs(tr, null);
  for (const v of rawVariables) addRefs(v, v.name);
  return counts;
}

// =================================================================
// API RESOURCES TO SHEET ROWS
// =================================================================

/**
 * Returns a parameter value as text. List and map parameters nest other
 * parameters instead of holding a value.
 * @param {Object} parameter - Tag Manager API Parameter.
 * @returns {string}
 */
function formatParameterValue(parameter) {
  if (parameter.list) return `[${parameter.list.map(formatParameterValue).join(', ')}]`;
  if (parameter.map) return `{${parameter.map.map(p => `${p.key}: ${formatParameterValue(p)}`).join(', ')}}`;
  return parameter.value ?? '';
}

/**
 * Converts a tag to a sheet row.
 * @param {Set<string>} sequencedTags - Names of the setup and teardown tags.
 */
function processGTMTag(tag, container, workspace, sequencedTags) {
  try {
    const tagData = {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',
      'Workspace': workspace.name || 'N/A',
      'Tag Name': tag.name || 'N/A',
      'Tag ID': tag.tagId || 'N/A',
      'Tag Type': tag.type || 'N/A',
      'Status': tag.paused ? 'Paused' : 'Active',
      'Last Modified': formatDate(tag.fingerprint) || 'N/A',
      'Notes': tag.notes || 'N/A'
    };

    if (tag.firingTriggerId && tag.firingTriggerId.length > 0) {
      tagData['Firing Triggers'] = tag.firingTriggerId.join(', ');
      tagData['Firing Count'] = tag.firingTriggerId.length;
    } else {
      tagData['Firing Triggers'] = sequencedTags.has(tag.name) ? 'Tag sequence' : 'No triggers';
      tagData['Firing Count'] = 0;
    }

    if (tag.blockingTriggerId && tag.blockingTriggerId.length > 0) {
      tagData['Blocking Triggers'] = tag.blockingTriggerId.join(', ');
      tagData['Blocking Count'] = tag.blockingTriggerId.length;
    } else {
      tagData['Blocking Triggers'] = 'N/A';
      tagData['Blocking Count'] = 0;
    }

    if (tag.parameter && tag.parameter.length > 0) {
      const keyParams = tag.parameter.slice(0, 3).map(p => `${p.key}=${formatParameterValue(p)}`);
      tagData['Key Parameters'] = keyParams.join('; ');
    } else {
      tagData['Key Parameters'] = 'N/A';
    }

    // Consent settings are part of the tag resource
    const consentStatus = tag.consentSettings?.consentStatus || 'NOT_SET';
    const consentTypes = (tag.consentSettings?.consentType?.list || [])
      .map(item => item.value)
      .filter(Boolean)
      .join(', ');
    tagData['Consent Status'] = consentStatus;
    tagData['Consent Types'] = consentTypes || 'N/A';

    tagData['Priority'] = tag.priority?.value || 'N/A';
    tagData['Firing Option'] = tag.tagFiringOption || 'N/A';
    
    tagData['Tag URL'] = tag.tagManagerUrl || 'N/A';
    
    const observations = [];
    if (tag.paused) observations.push('Tag paused');
    if (tagData['Firing Triggers'] === 'No triggers') observations.push('No firing triggers');
    if (tag.blockingTriggerId && tag.blockingTriggerId.length > 0) observations.push('Has blocking triggers');
    
    tagData['Observations'] = observations.join('; ') || 'N/A';

    return tagData;
    
  } catch (error) {
    logError('GTM', `Error processing tag ${tag.name}: ${error.message}`);
    return {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',
      'Tag Name': tag.name || 'N/A',
      'Tag ID': tag.tagId || 'N/A',
      'Observations': `Processing error: ${error.message}`
    };
  }
}

/**
 * Converts a variable to a sheet row.
 * @param {Object<string, number>} usageCounts - Result of countGTMVariableUsage.
 */
function processGTMVariable(variable, container, workspace, usageCounts) {
  try {
    const count = (usageCounts && usageCounts[variable.name]) || 0;
    const variableData = {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',  
      'Workspace': workspace.name || 'N/A',
      'Variable Name': variable.name || 'N/A',
      'Variable ID': variable.variableId || 'N/A',
      'Variable Type': variable.type || 'N/A',
      'Usage Status': count > 0 ? 'Used' : 'Unused',
      'Usage Count': count,
      'Last Modified': formatDate(variable.fingerprint) || 'N/A',
      'Notes': variable.notes || 'N/A'
    };

    if (variable.parameter && variable.parameter.length > 0) {
      const keyParams = variable.parameter.slice(0, 3).map(p => `${p.key}=${formatParameterValue(p)}`);
      variableData['Key Parameters'] = keyParams.join('; ');
    } else {
      variableData['Key Parameters'] = 'N/A';
    }

    variableData['Format Value'] = variable.formatValue || 'N/A';

    if (variable.enablingTriggerId && variable.enablingTriggerId.length > 0) {
      variableData['Enabling Triggers'] = variable.enablingTriggerId.join(', ');
    } else {
      variableData['Enabling Triggers'] = 'N/A';
    }

    if (variable.disablingTriggerId && variable.disablingTriggerId.length > 0) {
      variableData['Disabling Triggers'] = variable.disablingTriggerId.join(', ');
    } else {
      variableData['Disabling Triggers'] = 'N/A';
    }

    const observations = [];
    if (variable.enablingTriggerId && variable.enablingTriggerId.length > 0) {
      observations.push('Conditional variable');
    }
    if (count === 0) observations.push('Unused variable');
    if (variable.type === 'jsm') observations.push('Custom JavaScript');
    if (variable.type === 'c') observations.push('Constant');
    
    variableData['Observations'] = observations.join('; ') || 'N/A';

    return variableData;
    
  } catch (error) {
    logError('GTM', `Error processing variable ${variable.name}: ${error.message}`);
    return {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',
      'Variable Name': variable.name || 'N/A',
      'Variable ID': variable.variableId || 'N/A',
      'Observations': `Processing error: ${error.message}`
    };
  }
}

/**
 * Converts a trigger to a sheet row.
 * @param {Set<string>} usedTriggers - Result of findUsedTriggerIds.
 */
function processGTMTrigger(trigger, container, workspace, usedTriggers) {
  try {
    const triggerData = {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',
      'Workspace': workspace.name || 'N/A', 
      'Trigger Name': trigger.name || 'N/A',
      'Trigger ID': trigger.triggerId || 'N/A',
      'Trigger Type': trigger.type || 'N/A',
      'Last Modified': formatDate(trigger.fingerprint) || 'N/A',
      'Notes': trigger.notes || 'N/A'
    };

    // The field that holds the conditions depends on the trigger type
    const conditions = [...(trigger.customEventFilter || []), ...(trigger.autoEventFilter || []), ...(trigger.filter || [])];
    triggerData['Filters Summary'] = conditions.map(f => {
      const argument = key => f.parameter?.find(p => p.key === key)?.value || 'N/A';
      return `${argument('arg0')} ${f.type || 'N/A'} ${argument('arg1')}`;
    }).join(' & ') || 'No filters';

    // These fields are Parameter objects, not plain values
    const waitsForTags = trigger.waitForTags?.value === 'true';
    triggerData['Wait for Tags'] = waitsForTags ? 'Yes' : 'No';
    triggerData['Check Validation'] = trigger.checkValidation?.value === 'true' ? 'Yes' : 'No';
    triggerData['Wait Timeout'] = trigger.waitForTagsTimeout?.value || 'N/A';
    // Custom event triggers store the event name in the {{_event}} condition
    const eventCondition = trigger.customEventFilter?.find(f => f.parameter?.some(p => p.key === 'arg0' && p.value === '{{_event}}'));
    triggerData['Event Names'] = eventCondition?.parameter.find(p => p.key === 'arg1')?.value || trigger.eventName?.value || 'N/A';

    triggerData['Usage Status'] = usedTriggers.has(trigger.triggerId) ? 'Used' : 'Unused';

    const observations = [];
    if (triggerData['Usage Status'] === 'Unused') observations.push('Unused trigger');
    if (trigger.type === 'customEvent') observations.push('Custom event');
    if (trigger.type === 'pageview') observations.push('Page view');
    if (waitsForTags) observations.push('Waits for other tags');
    if (conditions.length === 0) observations.push('No filters - fires always');
    
    triggerData['Observations'] = observations.join('; ') || 'N/A';

    return triggerData;
    
  } catch (error) {
    logError('GTM', `Error processing trigger ${trigger.name}: ${error.message}`);
    return {
      'Container Name': container.name || 'N/A',
      'Container ID': container.containerId || 'N/A',
      'Trigger Name': trigger.name || 'N/A', 
      'Trigger ID': trigger.triggerId || 'N/A',
      'Observations': `Processing error: ${error.message}`
    };
  }
}

// =================================================================
// SHEET OUTPUT
// =================================================================

/**
 * Writes the three GTM sheets.
 */
function writeAggregatedGTMData(aggregatedData) {
  try {
    logEvent('GTM', 'Writing data to sheets...');
    
    writeToSheetFromObjects('GTM_TAGS', GTM_TAGS_HEADERS, aggregatedData.tags);
    writeToSheetFromObjects('GTM_VARIABLES', GTM_VARIABLES_HEADERS, aggregatedData.variables);
    writeToSheetFromObjects('GTM_TRIGGERS', GTM_TRIGGERS_HEADERS, aggregatedData.triggers);
    
    logEvent('GTM', 'Data written correctly to all sheets');
    
  } catch (error) {
    logError('GTM', `Error writing data: ${error.message}`);
    throw error;
  }
}

/**
 * Replaces the content of a sheet. Empty values are written as 'N/A'.
 */
function writeToSheetFromObjects(sheetName, headers, dataObjects) {
  const rows = dataObjects.map(obj =>
    headers.map(header => (obj[header] === undefined || obj[header] === null || obj[header] === '' ? 'N/A' : obj[header]))
  );
  writeToSheet(sheetName, headers, rows, true);
}
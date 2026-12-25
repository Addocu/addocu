// Regression harness for the add-on. Loads every *.js in Apps Script order into one
// global scope, with Google services stubbed. Used by audit.test.mjs.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.env.ADDOCU_ROOT || path.join(import.meta.dirname, '..');
const T0 = '2026-01-15T10:00:00Z';

// ---------- fake Google APIs ----------
const isDate = v => Object.prototype.toString.call(v) === '[object Date]';
const wallTime = d => d.toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' });
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i + 1));

function fakeApi({ accounts = 2, propertiesPer = 6, items = 3, tags = 8, status = {}, workspaces = 1, pageSize = 1000, enhancedMeasurement = true }) {
  const isAlpha = u => u.includes('/v1alpha/');
  const collections = {
    'admin:accounts': ['accounts', () => list(accounts, i => ({ name: `accounts/${i}`, displayName: `Account ${i}` }))],
    'admin:properties': ['properties', (u) => {
      const a = /ancestor:accounts\/(\d+)/.exec(decodeURIComponent(u))[1];
      return list(propertiesPer, i => ({ name: `properties/${a}${String(i).padStart(4, '0')}`, displayName: `Prop ${a}-${i}`, parent: `accounts/${a}`, currencyCode: 'EUR', timeZone: 'Europe/Madrid', createTime: T0, updateTime: T0, serviceLevel: 'GOOGLE_ANALYTICS_STANDARD' }));
    }],
    customDimensions: ['customDimensions', () => list(items, i => ({ displayName: `Dim ${i}`, parameterName: `dim_${i}`, scope: 'EVENT' }))],
    customMetrics: ['customMetrics', () => list(items, i => ({ displayName: `Met ${i}`, parameterName: `met_${i}`, measurementUnit: 'STANDARD', scope: 'EVENT' }))],
    dataStreams: ['dataStreams', () => list(1, i => ({ name: `properties/1/dataStreams/${i}`, displayName: 'Web', type: 'WEB_DATA_STREAM', createTime: T0, updateTime: T0, webStreamData: { measurementId: 'G-TEST', defaultUri: 'https://example.com' } }))],
    keyEvents: ['keyEvents', () => list(items, i => ({ eventName: `event_${i}`, custom: true, countingMethod: 'ONCE_PER_EVENT', createTime: T0 }))],
    googleAdsLinks: ['googleAdsLinks', () => [{ customerId: '123', createTime: T0 }]],
    firebaseLinks: ['firebaseLinks', () => []],
    bigQueryLinks: ['bigqueryLinks', () => [{ project: 'projects/p', dailyExportEnabled: true, createTime: T0 }]],
    audiences: ['audiences', () => list(2, i => ({ name: `properties/1/audiences/${i}`, displayName: `Aud ${i}`, membershipDurationDays: 30, createTime: T0 }))],
    channelGroups: ['channelGroups', () => [{ name: 'properties/1/channelGroups/1', displayName: 'Default', systemDefined: true, groupingRule: [{ displayName: 'Direct' }, { displayName: 'Email' }] }]],
    calculatedMetrics: ['calculatedMetrics', () => [{ name: 'properties/1/calculatedMetrics/x', calculatedMetricId: 'x', displayName: '=SUM(A1)', formula: '{{a}}/{{b}}', metricUnit: 'STANDARD' }]],
    'gtm:accounts': ['account', () => list(accounts, i => ({ accountId: String(i), name: `GTM ${i}` }))],
    containers: ['container', (u) => list(2, i => ({ containerId: /accounts\/(\d+)/.exec(u)[1] + i, publicId: `GTM-C${i}`, name: `site${i}.com` }))],
    workspaces: ['workspace', (u) => list(workspaces, i => ({ name: i === 1 ? 'Default Workspace' : `Workspace ${i}`, path: `${u.split('/v2/')[1].split('?')[0]}/${i}` }))],
    tags: ['tag', () => list(tags, i => ({ tagId: String(i), name: `Tag ${i}`, type: 'gaawe', fingerprint: '1768471200000', paused: i % 4 === 0, firingTriggerId: i % 3 ? ['1'] : undefined, parameter: [{ key: 'id', value: '{{Var 1}}' }, { key: 'settings', type: 'list', list: [{ type: 'map', map: [{ key: 'parameter', value: 'a' }, { key: 'parameterValue', value: '1' }] }] }] }))],
    variables: ['variable', () => list(4, i => ({ variableId: String(i), name: `Var ${i}`, type: 'c', fingerprint: '1768471200000' }))],
    triggers: ['trigger', () => list(3, i => ({ triggerId: String(i), name: `Trig ${i}`, type: 'customEvent', fingerprint: '1768471200000', customEventFilter: [{ type: 'equals', parameter: [{ key: 'arg0', value: '{{_event}}' }, { key: 'arg1', value: `ev_${i}` }] }] }))],
    'assets:search': ['assets', (u) => list(items, i => ({ name: `assets/r${i}`, title: `Report ${i}`, assetType: /assetTypes=(\w+)/.exec(u)[1], createTime: T0, updateTime: T0, owner: 'owner@example.com' }))],
  };
  const alphaOnly = ['audiences', 'channelGroups', 'calculatedMetrics', 'bigQueryLinks', 'enhancedMeasurementSettings'];
  return (url) => {
    const [p, qs = ''] = url.split('?');
    const last = p.split('/').pop();
    if (alphaOnly.includes(last) && !isAlpha(url)) return { code: 404, body: { error: { message: 'v1alpha only' } } };
    const forced = Object.entries(status).find(([k]) => url.includes(k));
    if (forced) return { code: forced[1], body: { error: { message: `forced ${forced[1]}` } } };
    if (last === 'dataRetentionSettings') return { code: 200, body: { eventDataRetention: 'TWO_MONTHS', resetUserDataOnNewActivity: true } };
    if (last === 'enhancedMeasurementSettings') return { code: 200, body: { streamEnabled: enhancedMeasurement, scrollsEnabled: true } };
    const key = collections[last] ? last : `${url.includes('tagmanager') ? 'gtm' : 'admin'}:${last}`;
    if (!collections[key]) return { code: 404, body: { error: { message: `no stub for ${p}` } } };
    const [field, make] = collections[key];
    const q = Object.fromEntries(qs.split('&').filter(Boolean).map(x => x.split('=').map(decodeURIComponent)));
    const all = make(url), size = Math.min(Number(q.pageSize || pageSize), pageSize), from = Number(q.pageToken || 0);
    const body = { [field]: all.slice(from, from + size) };
    if (from + size < all.length) body.nextPageToken = String(from + size);
    return { code: 200, body };
  };
}

// ---------- fake Apps Script ----------
export function load(opts = {}) {
  const count = {}, tick = (k) => { count[k] = (count[k] || 0) + 1; };
  const stats = { count, sleepMs: 0, urls: [] };
  const api = fakeApi(opts);
  const sheets = new Map(), alerts = [];
  const props = new Map(Object.entries(opts.props || {}));

  const makeSheet = (name) => {
    let rows = [], maxRows = 1000;
    const lastRow = () => rows.reduce((m, r, i) => (r?.some(c => c !== '' && c != null) ? i + 1 : m), 0);
    const width = () => rows.reduce((m, r) => Math.max(m, r?.length || 0), 0);
    const range = (r, c, nr = 1, nc = 1) => {
      tick('sheet.getRange');
      assert.ok(r >= 1 && c >= 1 && nr >= 1 && nc >= 1, `bad range ${name} ${r},${c},${nr},${nc}`);
      assert.ok(r + nr - 1 <= maxRows && c + nc - 1 <= 26, `outside the grid: ${name} ${r},${c},${nr},${nc}`);
      const base = {
        setValues(v) {
          tick('sheet.setValues');
          assert.equal(v.length, nr, 'row count mismatch');
          v.forEach((row, i) => { assert.equal(row.length, nc, 'column count mismatch'); rows[r - 1 + i] ||= []; row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); });
          return proxy;
        },
        setValue(v) { tick('sheet.setValue'); (rows[r - 1] ||= [])[c - 1] = v; return proxy; },
        // Real sheets return dates with the wall time read as UTC
        getValues: () => list(nr, i => list(nc, j => { const v = rows[r - 2 + i]?.[c - 2 + j] ?? ''; return isDate(v) ? new Date(wallTime(v) + 'Z') : v; })),
        getDisplayValues: () => list(nr, i => list(nc, j => { const v = rows[r - 2 + i]?.[c - 2 + j] ?? ''; return isDate(v) ? wallTime(v) : String(v); })),
        getValue: () => rows[r - 1]?.[c - 1] ?? '',
        setBackgrounds(v) { tick('sheet.format'); assert.equal(v.length, nr); return proxy; },
        clearContent() { for (let i = r - 1; i < r - 1 + nr; i++) rows[i] = []; return proxy; },
      };
      const proxy = new Proxy(base, { get: (t, k) => t[k] ?? ((...a) => { tick('sheet.format'); return proxy; }) });
      return proxy;
    };
    const base = {
      getMaxRows: () => maxRows, insertRowsAfter(_, n) { maxRows += n; },
      getName: () => name, getLastRow: lastRow, getLastColumn: width,
      getRange: (r, ...a) => (typeof r === 'string' ? range(1, 1) : range(r, ...a)),
      getDataRange: () => range(1, 1, Math.max(1, lastRow()), Math.max(1, width())),
      clear() { tick('sheet.clear'); rows = []; return base; },
      deleteRows(a, n) { rows.splice(a - 1, n); },
      dump: () => list(lastRow(), i => list(width(), j => rows[i - 1]?.[j - 1] ?? '')),
    };
    return new Proxy(base, { get: (t, k) => t[k] ?? (() => { tick('sheet.format'); }) });
  };

  const ss = {
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { tick('ss.insertSheet'); sheets.set(n, makeSheet(n)); return sheets.get(n); },
    getSheets: () => [...sheets.values()], setActiveSheet() {}, getName: () => 'Test', getSpreadsheetTimeZone: () => 'Europe/Madrid', getId: () => 'test',
  };
  const chain = () => new Proxy({}, { get: (_, k) => (...a) => { if (/^add(Item|SubMenu|ToUi|Separator)$/.test(k)) menu.push(a); return chain(); } });
  const menu = [], templates = {};
  const ui = {
    ButtonSet: { OK: 'OK', YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', YES: 'YES', NO: 'NO' },
    alert: (...a) => { alerts.push(a); return 'OK'; }, createAddonMenu: chain, createMenu: chain,
    showSidebar() {}, showModalDialog() {},
  };
  const respond = (r) => { stats.urls.push(r.url); const { code, body } = api(r.url); return { getResponseCode: () => code, getContentText: () => JSON.stringify(body) }; };
  const userProperties = {
    getProperty: (k) => { tick('props.read'); return props.get(k) ?? null; },
    getProperties: () => { tick('props.read'); return Object.fromEntries(props); },
    setProperty: (k, v) => { tick('props.write'); props.set(k, String(v)); },
    setProperties: (o) => { tick('props.write'); for (const [k, v] of Object.entries(o)) props.set(k, String(v)); },
    deleteProperty: (k) => { tick('props.write'); props.delete(k); },
  };
  const quiet = () => {};
  const ctx = vm.createContext({
    console: { log: quiet, warn: quiet, error: quiet, info: quiet },
    SpreadsheetApp: { getActiveSpreadsheet: () => { tick('getActiveSpreadsheet'); return ss; }, getUi: () => ui, flush: quiet, BorderStyle: {} },
    PropertiesService: { getUserProperties: () => userProperties, getScriptProperties: () => userProperties, getDocumentProperties: () => userProperties },
    Session: { getActiveUser: () => ({ getEmail: () => { tick('Session.getEmail'); return 'tester@example.com'; } }) },
    ScriptApp: { getOAuthToken: () => { tick('getOAuthToken'); return 'stub'; } },
    HtmlService: { createHtmlOutputFromFile: chain, createHtmlOutput: chain,
      createTemplateFromFile: (name) => { const t = { evaluate: chain }; templates[name] = t; return t; } },
    Utilities: {
      sleep: (ms) => { stats.sleepMs += ms; },
      formatDate: (d, tz) => d.toLocaleString('sv-SE', { timeZone: tz }),
    },
    UrlFetchApp: {
      fetch: (url, o) => { tick('UrlFetch.fetch'); return respond({ url, ...o }); },
      fetchAll: (reqs) => { tick('UrlFetch.fetchAll'); return reqs.map(respond); },
    },
  });
  // Apps Script shares one global scope across files. A later duplicate silently wins.
  for (const f of fs.readdirSync(root).filter(f => f.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  }
  return {
    g: ctx, stats, alerts, props, menu, templates,
    dump: () => Object.fromEntries([...sheets].filter(([n]) => n !== 'LOGS').map(([n, s]) => [n, s.dump()])),
    logs: () => { ctx.flushLogs(); return sheets.get('LOGS')?.dump() || []; },
  };
}

export function audit(app) {
  return ['syncGA4Core', 'syncGTMCore', 'syncLookerStudioCore'].map(f => app.g[f]());
}

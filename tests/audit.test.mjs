// Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load, audit } from './harness.mjs';

const root = path.join(import.meta.dirname, '..');
const counts = (app) => Object.fromEntries(Object.entries(app.dump()).map(([k, r]) => [k, r.length - 1]));
const column = (app, sheet, name) => { const [h, ...rows] = app.dump()[sheet]; assert.ok(h.includes(name), name); return rows.map(r => r[h.indexOf(name)]); };
const NORMAL = {
  GA4_PROPERTIES: 12, GA4_CUSTOM_DIMENSIONS: 36, GA4_CUSTOM_METRICS: 36, GA4_DATA_STREAMS: 12, GA4_KEY_EVENTS: 36,
  GA4_LINKS: 24, GA4_AUDIENCES: 24, GA4_CHANNEL_GROUPS: 12, GA4_CALCULATED_METRICS: 12,
  GTM_TAGS: 32, GTM_VARIABLES: 16, GTM_TRIGGERS: 12, LOOKER_STUDIO: 3, LOOKER_DATA_SOURCES: 3,
};

test('audit writes every resource, with and without paging', () => {
  for (const opts of [{}, { pageSize: 2 }]) {
    const app = load(opts);
    assert.deepEqual(audit(app).map(r => r.status), ['SUCCESS', 'SUCCESS', 'SUCCESS']);
    assert.deepEqual(counts(app), NORMAL);
    assert.equal(app.stats.sleepMs, 0);
  }
});

test('large accounts grow the sheet past 1000 rows', () => {
  const app = load({ accounts: 3, propertiesPer: 40, items: 10, tags: 60 });
  audit(app);
  assert.equal(counts(app).GA4_CUSTOM_DIMENSIONS, 1200);
});

test('field values', () => {
  const app = load(); audit(app);
  assert.equal(column(app, 'GTM_TRIGGERS', 'Event Names')[0], 'ev_1');
  assert.deepEqual(column(app, 'GTM_TRIGGERS', 'Usage Status').slice(0, 3), ['Used', 'Unused', 'Unused']);
  assert.equal(column(app, 'GTM_TAGS', 'Last Modified')[0], '2026-01-15 11:00:00');
  assert.equal(column(app, 'GA4_DATA_STREAMS', 'Enhanced Events')[0], 'Scrolls');
  assert.equal(column(app, 'GA4_CALCULATED_METRICS', 'Display Name')[0], "'=SUM(A1)");
  assert.ok(column(app, 'GA4_LINKS', 'Link Type').includes('BigQuery'));
  assert.equal(column(app, 'GTM_TAGS', 'Key Parameters')[0], 'id={{Var 1}}; settings=[{parameter: a, parameterValue: 1}]');
});

test('a denied resource is reported, not retried, and does not stop the audit', () => {
  const app = load({ status: { customMetrics: 403 } });
  const [ga4] = audit(app);
  assert.equal(ga4.status, 'SUCCESS');
  assert.equal(ga4.details.failedRequests, 12);
  assert.equal(app.stats.sleepMs, 0);
});

test('a container with a failed workspace adds no rows', () => {
  const app = load({ workspaces: 2, status: { 'containers/11/workspaces/2/tags': 403 }, props: { ADDOCU_GTM_WORKSPACES_FILTER: 'Workspace' } });
  audit(app);
  assert.equal(counts(app).GTM_TAGS, 48);
  assert.ok(!column(app, 'GTM_TAGS', 'Container ID').includes('11'));
});

test('text that Sheets could read as a formula is escaped', () => {
  const { g } = load();
  for (const text of ['=A1', '+A1', '-A1', '@A1']) assert.equal(g.formatCellValue(text), `'${text}`);
  assert.equal(g.formatCellValue('GA4 - purchase'), 'GA4 - purchase');
});

test('complete audit reports a failed service and keeps its old data', () => {
  const opts = { status: {} };
  const app = load(opts);
  assert.equal(app.g.executeCompleteAudit(['ga4', 'gtm', 'looker']).success, true);
  opts.status.tagmanager = 403;
  const second = app.g.executeCompleteAudit(['ga4', 'gtm', 'looker']);
  assert.equal(second.success, true);
  assert.equal(second.failures.length, 1);
  assert.match(second.failures[0], /^GTM/);
  assert.equal(counts(app).GTM_TAGS, 32);
  assert.equal(counts(app).ACTIVITY_HISTORY, 2);
});

test('sidebar filters are saved, applied and cleared', () => {
  const app = load();
  const run = (filters, services) => app.g.executeAuditWithFilters({ services, filters });
  run({ ga4Properties: ['properties/10001'], gtmContainers: ['GTM-C1'] }, ['ga4', 'gtm']);
  assert.equal(counts(app).GA4_PROPERTIES, 1);
  assert.equal(counts(app).GTM_TAGS, 16);
  assert.equal(app.g.getUserConfig().syncLooker, false);
  run({}, ['ga4', 'gtm', 'looker']);
  assert.equal(counts(app).GA4_PROPERTIES, 12);
  assert.equal(app.g.getUserConfig().ga4Properties, '');
  assert.equal(app.g.getUserConfig().syncLooker, true);
});

test('dashboard data matches the sheets', () => {
  const app = load();
  assert.equal(app.g.getHtmlDashboardData().hasRealData, false);
  app.g.executeCompleteAudit(['ga4', 'gtm', 'looker']);
  const d = app.g.getHtmlDashboardData();
  assert.equal(d.kpis.totalAssets, Object.values(NORMAL).reduce((a, b) => a + b));
  assert.equal(d.kpis.totalContainers, 4);
  assert.equal(d.quality.tagsWithoutTriggers.length, 8);
  assert.equal(d.quality.orphanTriggers.length, 8);
  assert.equal(d.quality.pausedTags.length, 8);
  assert.equal(d.quality.unusedVariables.length, 12);
  assert.equal(d.quality.shortRetention.length, 12);
  assert.equal(d.quality.shortRetention[0], 'Prop 1-1 (10001)');
  assert.equal(d.quality.noEnhancedMeasurement.length, 0);
  assert.deepEqual([...d.charts.gtmTagBreakdown.labels], ['GA4 event']);
  assert.equal(d.history.length, 1);
  assert.equal(d.history[0].ga4, 204);
  assert.equal(d.history[0].date, d.lastAudit.looker);
});

test('enhanced measurement is reported only when it is known to be off', () => {
  const listed = (opts) => {
    const app = load(opts);
    app.g.executeCompleteAudit(['ga4']);
    return app.g.getHtmlDashboardData().quality.noEnhancedMeasurement;
  };
  assert.equal(listed({ enhancedMeasurement: false })[0], 'Web (Prop 1-1)');
  assert.equal(listed({ status: { enhancedMeasurementSettings: 403 } }).length, 0);
});

test('dashboard page embeds the data without breaking its script block', () => {
  const app = load();
  app.g.executeCompleteAudit(['gtm']);
  const data = app.g.getHtmlDashboardData();
  data.quality.orphanTriggers = ['</script><script>alert(1)</script>'];
  app.g.getHtmlDashboardData = () => data;
  app.g.openHtmlDashboard();
  const embedded = app.templates.interactive_dashboard.initialData;
  assert.ok(!embedded.includes('<'));
  assert.deepEqual(JSON.parse(embedded), JSON.parse(JSON.stringify(data)));
  assert.ok(fs.readFileSync(path.join(root, 'interactive_dashboard.html'), 'utf8').includes('<?!= initialData ?>'));
});

test('menu items, triggers and google.script.run calls point at real functions', () => {
  const app = load();
  app.g.onOpen({});
  const targets = app.menu.filter(a => a.length === 2 && typeof a[1] === 'string').map(a => a[1]);
  assert.ok(targets.length > 5);
  for (const f of ['configuration.html', 'interactive_dashboard.html']) {
    for (const [, chain] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/google\.script\.run([\s\S]*?\n\s*\.(?!with)\w+\([^\n]*\);)/g)) {
      targets.push(/\.(\w+)\([^\n]*\);$/.exec(chain)[1]);
    }
  }
  const manifest = fs.readFileSync(path.join(root, 'appsscript.json'), 'utf8');
  for (const [, name] of manifest.matchAll(/"(?:runFunction|onTriggerFunction|functionName)":\s*"(\w+)"/g)) targets.push(name);
  for (const name of targets) assert.equal(typeof app.g[name], 'function', name);
  assert.ok(targets.includes('getHtmlDashboardData') && targets.includes('executeAuditWithFilters'), targets.join());
});

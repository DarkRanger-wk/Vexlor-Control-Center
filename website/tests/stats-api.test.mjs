import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { onRequestGet } from '../functions/api/stats.js';

const testsDirectory = dirname(fileURLToPath(import.meta.url));

test('first-installation counter uses unique telemetry installations, not GitHub asset downloads', async () => {
  const queries = [];
  const now = Math.floor(Date.now() / 1000);
  const row = {
    totalInstallations: 27,
    activeUsers: 4,
    usersToday: 5,
    currentUsers: 2,
    avgSessionMinutes: 8,
    totalTrackedHours: 12,
    lastUpdated: now - 40,
    avgDailyUsageMinutes: 20,
  };
  const db = {
    prepare(sql) {
      queries.push(sql);
      return {
        bind() {
          return {
            first: async () => row,
            all: async () => ({ results: [] }),
          };
        },
      };
    },
  };

  const response = await onRequestGet({
    request: new Request('https://www.vexlor.de/api/stats'),
    env: { DB: db },
  });
  const body = await response.json();
  const schema = await readFile(join(testsDirectory, '..', 'migrations', '0001_init.sql'), 'utf8');

  assert.equal(response.status, 200);
  assert.equal(body.firstInstallations, 27);
  assert.match(queries[0], /COUNT\(\*\) FROM installations/);
  assert.match(schema, /install_id TEXT PRIMARY KEY/);
  assert.doesNotMatch(queries[0], /github|download_count/i);
});

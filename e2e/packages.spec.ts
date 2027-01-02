import { createHash } from 'node:crypto';

import { expect, Page, test } from '@playwright/test';

import { openTerminal, run, terminalText } from './terminal';

/**
 * `pkg` adds plugins that are not bundled with the app. It asks the Plugin store
 * (plugins.qodalis.com, API under /api/v1/qd/marketplace) which plugins exist and
 * which version fits, then downloads the bundle from the unpkg/jsDelivr CDNs and
 * checks it against the SHA-384 the store recorded. The network is mocked, and any
 * other external request is aborted so the tests never reach the internet: one
 * sample package, served as the IIFE bundle every plugin publishes (it registers
 * itself with the engine through window.__cliModuleRegistry, as bootCliModule does).
 */
const SAMPLE = {
  name: '@qodalis/cli-e2e-sample',
  version: '1.0.0',
  description: 'Sample package for the end-to-end tests',
  umd: './umd/index.global.js',
  unpkg: './umd/index.global.js',
};

const BUNDLE = `"use strict";
(() => {
  const module = {
    apiVersion: 3,
    name: '${SAMPLE.name}',
    processors: [{
      command: 'e2e-sample',
      description: 'Says hello from an added package',
      processCommand: async (_, context) => context.writer.writeln('Hello from an added package'),
    }],
  };
  window.__cliModuleRegistry && window.__cliModuleRegistry.register(module);
})();`;

const INTEGRITY = `sha384-${createHash('sha384').update(BUNDLE, 'utf8').digest('base64')}`;
const STORE_API = 'https://plugins.qodalis.com/api/v1/qd/marketplace';

const SUMMARY = {
  name: SAMPLE.name,
  kind: 'web',
  shortName: 'e2e-sample',
  description: SAMPLE.description,
  category: 'tools',
  tags: [],
  publisher: { id: 'qodalis', name: 'Qodalis', verified: true },
  official: true,
  featured: false,
  downloads: { weekly: 0 },
  latest: SAMPLE.version,
  compatible: true,
  version: SAMPLE.version,
  updatedAt: '2026-12-01T00:00:00Z',
};

const DETAIL = {
  ...SUMMARY,
  status: 'listed',
  screenshots: [],
  serverPackages: [],
  readme: '',
  createdAt: '2026-12-01T00:00:00Z',
  versions: [
    {
      version: SAMPLE.version,
      apiVersion: 3,
      coreRange: null,
      bundle: './umd/index.global.js',
      integrity: INTEGRITY,
      size: BUNDLE.length,
      publishedAt: '2026-12-01T00:00:00Z',
      status: 'listed',
    },
  ],
};

/**
 * Mocks the Plugin store and the CDNs; returns the URLs requested from them and
 * the external URLs that were not mocked (and aborted), which every test expects to be empty.
 */
async function mockRegistry(page: Page): Promise<{ requests: string[]; blocked: string[] }> {
  const requests: string[] = [];
  const blocked: string[] = [];
  // Registered first, so the specific routes below win: nothing else leaves the machine.
  await page.route(
    (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
    (route) => {
      blocked.push(route.request().url());
      return route.abort();
    },
  );
  await page.route(`${STORE_API}/**`, (route) => {
    const url = new URL(route.request().url());
    requests.push(url.href);
    const path = url.pathname.replace('/api/v1/qd/marketplace', '');
    if (path === '/plugins') {
      return route.fulfill({ json: { items: [SUMMARY], total: 1, page: 1, pageSize: 100 } });
    }
    if (path === '/resolve') {
      const name = url.searchParams.get('name');
      const matches = url.searchParams.get('kind') !== 'all' && (name === SAMPLE.name || name === 'e2e-sample');
      return route.fulfill({ json: { matches: matches ? [SUMMARY] : [] } });
    }
    if (path === `/plugins/${encodeURIComponent(SAMPLE.name)}`) {
      return route.fulfill({ json: DETAIL });
    }
    return route.fulfill({ status: 404, json: { error: 'not found' } });
  });
  await page.route('https://registry.npmjs.org/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({ status: 404, json: { error: 'not found' } });
  });
  await page.route(/^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net\/npm)\/.*/, (route) => {
    const url = decodeURIComponent(route.request().url());
    requests.push(url);
    if (!url.includes(SAMPLE.name)) {
      return route.fulfill({ status: 404, body: 'Not found' });
    }
    return url.endsWith('/package.json')
      ? route.fulfill({ json: SAMPLE })
      : route.fulfill({ body: BUNDLE, contentType: 'application/javascript' });
  });
  return { requests, blocked };
}

test.describe('packages (pkg)', () => {
  // Requests the service worker passes on are not seen by page.route.
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'same on desktop'));

  test('pkg browse lists packages that can be added', async ({ page }) => {
    const { requests, blocked } = await mockRegistry(page);
    await openTerminal(page);
    await run(page, 'pkg browse');
    // At phone width the table cuts the long name in the middle (`e2e-…le`).
    await expect.poll(() => terminalText(page)).toMatch(/^e2e-\S*le\b.*v1\.0\.0\s+\S+ not installed/m);
    expect(requests.some((url) => url.startsWith(`${STORE_API}/plugins`))).toBe(true);
    expect(blocked).toEqual([]);
  });

  test('pkg add installs a package that is not bundled; it stays after a reload', async ({ page }) => {
    const { requests, blocked } = await mockRegistry(page);
    await openTerminal(page);
    await run(page, 'pkg add e2e-sample');
    await expect.poll(() => terminalText(page)).toMatch(/Package @qodalis\/cli-e2e-sample@1\.0\.0 added/);
    expect(requests.some((url) => url.endsWith('/umd/index.global.js'))).toBe(true);

    await run(page, 'e2e-sample');
    await expect.poll(() => terminalText(page)).toContain('Hello from an added package');

    await page.reload();
    await openTerminal(page);
    await run(page, 'pkg ls');
    await expect.poll(() => terminalText(page)).toMatch(/Installed with pkg[\s\S]*e2e-sample\s+1\.0\.0/);
    await run(page, 'e2e-sample');
    await expect.poll(() => terminalText(page)).toContain('Hello from an added package');
    expect(blocked).toEqual([]);
  });
});

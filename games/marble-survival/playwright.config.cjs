'use strict';
const { defineConfig } = require('@playwright/test');
// The Marble spec starts its own real authority. Do not run four unrelated
// game servers during its GPU timing measurements or require their readiness.
// CI defaults to an explicit software diagnostic. Set MARBLE_NATIVE_SOFTWARE=0
// on a selected device to remove that request; recorded GL identity, not this
// option, determines whether a renderer is actually hardware accelerated.
const softwareDiagnostic = process.env.MARBLE_NATIVE_SOFTWARE !== '0';
module.exports = defineConfig({
  testDir: '../../tests/browser',
  testMatch: 'marble-*.spec.cjs',
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  retries: 0,
  use: { headless: true, trace: 'retain-on-failure',
    launchOptions: { args: softwareDiagnostic ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [] } },
  reporter: [['list']],
});

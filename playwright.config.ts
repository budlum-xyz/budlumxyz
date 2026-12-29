import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The page as it was built, served the way GitHub Pages does it. Where a Chrome is installed it is used; elsewhere Playwright brings its own.
const chrome = process.env.CHROME ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
export default defineConfig({
  testDir: 'tests/e2e', timeout: 45_000, expect: { timeout: 8000 }, fullyParallel: true, workers: process.env.CI ? 2 : 2, retries: process.env.CI ? 1 : 0, reporter: process.env.CI ? [['list'], ['github']] : 'list', forbidOnly: Boolean(process.env.CI),
  use: { baseURL: 'http://127.0.0.1:4173', locale: 'tr-TR', timezoneId: 'Europe/Istanbul', screenshot: 'only-on-failure', trace: 'retain-on-failure', launchOptions: { ...(chrome ? { executablePath: chrome } : {}), args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--proxy-bypass-list=127.0.0.1'] } },
  projects: [{ name: 'desk', use: { viewport: { width: 1440, height: 900 } }, testIgnore: /phone/ }, { name: 'phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, testMatch: /phone|axe|chaos/ }],
  webServer: { command: 'node scripts/preview.ts 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
});

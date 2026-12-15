const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/browser',
  use: {
    baseURL: process.env.TRAINING_E2E_URL || 'http://127.0.0.1:58000',
    launchOptions: { executablePath: process.env.TRAINING_E2E_CHROME }
  }
});

// Playwright Test Fixtures - Shared authentication and utilities
const { test: baseTest } = require('@playwright/test');

const test = baseTest.extend({
  authenticatedPage: async ({ page }, use) => {
    // Navigate to app
    await page.goto('/');
    
    // Set authenticated state in localStorage
    await page.evaluate(() => {
      localStorage.setItem('isAuthenticated', 'true');
      localStorage.setItem('username', 'Admin');
    });
    
    // Reload to apply authentication
    await page.reload();
    
    // Use the authenticated page in tests
    await use(page);
    
    // Cleanup
    await page.evaluate(() => {
      localStorage.removeItem('isAuthenticated');
      localStorage.removeItem('username');
    });
  },
});

module.exports = { test };

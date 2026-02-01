/**
 * Test Setup and Configuration
 * Runs before all tests
 */

import { beforeAll, afterAll, vi } from 'vitest';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.ANTHROPIC_API_KEY = 'test-api-key-12345';
process.env.REAPER_MCP_PATH = '/test/path/to/reaper-mcp';
process.env.PORT = '3001';
process.env.WS_PORT = '3002';

// Global test setup
beforeAll(() => {
  // Suppress console output during tests (optional)
  // vi.spyOn(console, 'log').mockImplementation(() => {});
  // vi.spyOn(console, 'error').mockImplementation(() => {});
  // vi.spyOn(console, 'warn').mockImplementation(() => {});
});

// Global test cleanup
afterAll(() => {
  // Restore console if mocked
  // vi.restoreAllMocks();
});

// Add custom matchers if needed
expect.extend({
  toBeValidJSON(received) {
    try {
      JSON.parse(received);
      return {
        pass: true,
        message: () => `Expected ${received} not to be valid JSON`
      };
    } catch (e) {
      return {
        pass: false,
        message: () => `Expected ${received} to be valid JSON`
      };
    }
  }
});

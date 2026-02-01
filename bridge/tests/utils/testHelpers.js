/**
 * Test Helper Utilities
 * Common testing utilities and assertion helpers
 */

import { vi } from 'vitest';

/**
 * Wait for a specified amount of time
 */
export const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Wait for a condition to be true
 */
export const waitFor = async (condition, timeout = 5000, interval = 50) => {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return true;
    }
    await wait(interval);
  }

  throw new Error(`Condition not met within ${timeout}ms`);
};

/**
 * Wait for a mock function to be called
 */
export const waitForMockCall = async (mockFn, timeout = 5000) => {
  return waitFor(() => mockFn.mock.calls.length > 0, timeout);
};

/**
 * Create a spy on console methods
 */
export const createConsoleSpy = () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  return {
    log,
    error,
    warn,
    restore: () => {
      log.mockRestore();
      error.mockRestore();
      warn.mockRestore();
    }
  };
};

/**
 * Assert that a value is valid JSON
 */
export const assertValidJSON = (value) => {
  expect(() => JSON.parse(value)).not.toThrow();
};

/**
 * Assert that an object matches a schema
 */
export const assertMatchesSchema = (obj, schema) => {
  for (const [key, type] of Object.entries(schema)) {
    expect(obj).toHaveProperty(key);
    expect(typeof obj[key]).toBe(type);
  }
};

/**
 * Create a mock WebSocket message event
 */
export const createMessageEvent = (data) => {
  const message = typeof data === 'string' ? data : JSON.stringify(data);
  return Buffer.from(message);
};

/**
 * Extract text content from Claude response
 */
export const extractTextFromResponse = (response) => {
  if (!response.content) return '';

  const textBlocks = response.content.filter(block => block.type === 'text');
  return textBlocks.map(block => block.text).join('\n\n');
};

/**
 * Extract tool use blocks from Claude response
 */
export const extractToolUseBlocks = (response) => {
  if (!response.content) return [];
  return response.content.filter(block => block.type === 'tool_use');
};

/**
 * Create a mock HTTP request object
 */
export const createMockRequest = (options = {}) => ({
  method: options.method || 'GET',
  url: options.url || '/',
  headers: options.headers || {},
  body: options.body || {},
  query: options.query || {},
  params: options.params || {}
});

/**
 * Create a mock HTTP response object
 */
export const createMockResponse = () => {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    sendStatus: vi.fn().mockReturnThis(),
    header: vi.fn().mockReturnThis()
  };
  return res;
};

/**
 * Assert WebSocket message structure
 */
export const assertWebSocketMessage = (message, expectedType) => {
  expect(message).toHaveProperty('type', expectedType);
  expect(message).toHaveProperty('timestamp');
  expect(typeof message.timestamp).toBe('number');
};

/**
 * Assert successful tool execution
 */
export const assertToolSuccess = (result) => {
  expect(result).toHaveProperty('content');
  expect(Array.isArray(result.content)).toBe(true);
  expect(result.content.length).toBeGreaterThan(0);
};

/**
 * Mock process.exit to prevent test termination
 */
export const mockProcessExit = () => {
  const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {});
  return {
    exitSpy,
    restore: () => exitSpy.mockRestore()
  };
};

/**
 * Suppress console output during tests
 */
export const suppressConsole = () => {
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;

  console.log = vi.fn();
  console.error = vi.fn();
  console.warn = vi.fn();

  return () => {
    console.log = originalLog;
    console.error = originalError;
    console.warn = originalWarn;
  };
};

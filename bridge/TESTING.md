# Testing Documentation

Comprehensive testing infrastructure for the LLM DAW Bridge Server.

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Test Structure](#test-structure)
- [Running Tests](#running-tests)
- [Writing Tests](#writing-tests)
- [Mock Implementations](#mock-implementations)
- [Test Utilities](#test-utilities)
- [Coverage Requirements](#coverage-requirements)
- [CI/CD Integration](#cicd-integration)
- [Troubleshooting](#troubleshooting)

## Overview

The bridge server uses **Vitest** as its testing framework, providing:

- ✅ Fast execution with ES modules support
- ✅ Comprehensive mocking capabilities
- ✅ Code coverage reporting
- ✅ Watch mode for development
- ✅ No external dependencies required (Reaper, Claude API)

### Test Philosophy

- **Unit tests**: Test individual components in isolation
- **Integration tests**: Test complete message flows end-to-end
- **Mocking**: All external dependencies are mocked for fast, reliable tests
- **Coverage**: Maintain >80% code coverage across all metrics

## Quick Start

### Installation

```bash
# Install dependencies (includes Vitest)
npm install

# Run all tests
npm test

# Run tests in watch mode (development)
npm run test:watch

# Generate coverage report
npm run test:coverage

# Open Vitest UI
npm run test:ui
```

### Running Specific Tests

```bash
# Run only unit tests
npx vitest run tests/unit

# Run only integration tests
npx vitest run tests/integration

# Run specific test file
npx vitest run tests/unit/websocketServer.test.js

# Run tests matching pattern
npx vitest run -t "WebSocket"
```

## Test Structure

```
bridge/
├── tests/
│   ├── setup.js                          # Global test setup
│   ├── unit/                             # Unit tests
│   │   ├── websocketServer.test.js       # WebSocket server tests
│   │   ├── claudeController.test.js      # Claude controller tests
│   │   ├── mcpClient.test.js             # MCP client tests
│   │   └── server.test.js                # Main server tests
│   ├── integration/                      # Integration tests
│   │   └── fullFlow.test.js              # End-to-end flow tests
│   ├── mocks/                            # Mock implementations
│   │   ├── mockAnthropicSDK.js           # Mock Claude API
│   │   ├── mockMCPClient.js              # Mock Reaper MCP
│   │   └── mockWebSocket.js              # Mock WebSocket
│   ├── fixtures/                         # Test data
│   │   ├── messages.js                   # Message fixtures
│   │   └── tools.js                      # Tool fixtures
│   └── utils/                            # Test utilities
│       └── testHelpers.js                # Helper functions
├── vitest.config.js                      # Vitest configuration
└── package.json                          # Test scripts
```

## Running Tests

### Available NPM Scripts

| Command | Description |
|---------|-------------|
| `npm test` | Run all tests once (CI mode) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Generate coverage report |
| `npm run test:ui` | Open Vitest UI in browser |

### Watch Mode

Ideal for development - automatically reruns tests on file changes:

```bash
npm run test:watch
```

Features:
- Press `a` to run all tests
- Press `f` to run only failed tests
- Press `u` to update snapshots
- Press `q` to quit

### Coverage Report

Generate detailed coverage reports:

```bash
npm run test:coverage
```

Reports are generated in:
- **Terminal**: Text summary
- **HTML**: `coverage/index.html` (open in browser)
- **LCOV**: `coverage/lcov.info` (for CI tools)

### Vitest UI

Interactive test runner with browser UI:

```bash
npm run test:ui
```

Opens browser interface showing:
- Test results and execution time
- Code coverage visualization
- Test file structure
- Console output

## Writing Tests

### Basic Test Structure

```javascript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('Component Name', () => {
  let component;

  beforeEach(() => {
    // Setup before each test
    component = new Component();
  });

  afterEach(() => {
    // Cleanup after each test
    vi.clearAllMocks();
  });

  describe('Feature Group', () => {
    it('should do something specific', () => {
      // Arrange
      const input = 'test';

      // Act
      const result = component.doSomething(input);

      // Assert
      expect(result).toBe('expected');
    });
  });
});
```

### Using Mocks

#### Mock MCP Client

```javascript
import { MockMCPClient } from '../mocks/mockMCPClient.js';

const mockMCP = MockMCPClient.createDefaultMock();

// Customize behavior
mockMCP.callTool.mockResolvedValue({ success: true });

// Verify calls
expect(mockMCP.callTool).toHaveBeenCalledWith('set_tempo', { bpm: 120 });
```

#### Mock Anthropic Client

```javascript
import { MockAnthropicClient } from '../mocks/mockAnthropicSDK.js';

// Simple text response
const mock = MockAnthropicClient.createDefaultMock();

// Tool use response
const mock = MockAnthropicClient.createToolUseMock(
  'set_tempo',
  { bpm: 120 },
  { success: true }
);

// Error response
const mock = MockAnthropicClient.createErrorMock('API Error');
```

#### Mock WebSocket

```javascript
import { MockWebSocket } from '../mocks/mockWebSocket.js';

const ws = new MockWebSocket();

// Simulate client sending message
ws.simulateMessage({ type: 'chat_message', data: { text: 'Hello' } });

// Simulate disconnect
ws.simulateClose();

// Verify message sent
expect(ws.send).toHaveBeenCalledWith(expect.stringContaining('response'));
```

### Test Fixtures

Use predefined test data for consistency:

```javascript
import { chatMessage, getToolsMessage } from '../fixtures/messages.js';
import { defaultToolsList } from '../fixtures/tools.js';

// Create test message
const msg = chatMessage('Create a beat');

// Use default tools
mockMCP.getTools.mockReturnValue(defaultToolsList);
```

### Test Utilities

Helper functions for common test operations:

```javascript
import { wait, waitFor, waitForMockCall } from '../utils/testHelpers.js';

// Wait for specific time
await wait(100);

// Wait for condition
await waitFor(() => component.isReady === true);

// Wait for mock to be called
await waitForMockCall(mockFunction);
```

### Async Testing

```javascript
it('should handle async operations', async () => {
  const promise = component.asyncMethod();

  // Wait for completion
  await expect(promise).resolves.toEqual(expectedValue);

  // Or test rejection
  await expect(promise).rejects.toThrow('Error message');
});
```

### Testing Errors

```javascript
it('should handle errors gracefully', async () => {
  // Make mock throw error
  mockMCP.callTool.mockRejectedValue(new Error('Tool failed'));

  // Verify error handling
  await expect(controller.sendMessage('Test')).rejects.toThrow('Tool failed');

  // Or verify graceful degradation
  const result = await controller.sendMessage('Test');
  expect(result).toHaveProperty('error');
});
```

## Mock Implementations

### MockMCPClient

Simulates Reaper MCP server without requiring actual Reaper installation.

**Methods:**
- `createDefaultMock()` - Standard MCP client with default tools
- `createConnectionFailureMock()` - Simulates connection failure
- `createToolFailureMock(toolName)` - Simulates specific tool failure
- `createCustomToolsMock(tools)` - Custom tool list

**Example:**
```javascript
const mockMCP = MockMCPClient.createDefaultMock();

// Verify connection
expect(mockMCP.connect).toHaveBeenCalled();

// Verify tool execution
expect(mockMCP.callTool).toHaveBeenCalledWith('set_tempo', { bpm: 120 });
```

### MockAnthropicClient

Simulates Claude API without making real API calls.

**Methods:**
- `createDefaultMock()` - Simple text response
- `createToolUseMock(tool, input, result)` - Tool execution flow
- `createErrorMock(errorMsg)` - API error simulation
- `createMultipleToolUseMock(tools)` - Multiple tool execution

**Example:**
```javascript
const mock = MockAnthropicClient.createToolUseMock(
  'set_tempo',
  { bpm: 120 },
  { success: true }
);

// Verify API called with correct parameters
expect(mock.messages.create).toHaveBeenCalledWith(
  expect.objectContaining({
    model: 'claude-sonnet-4-5-20250929',
    messages: expect.any(Array),
    tools: expect.any(Array)
  })
);
```

### MockWebSocket

Simulates WebSocket connections for testing server-client communication.

**Classes:**
- `MockWebSocket` - Individual client connection
- `MockWebSocketServer` - WebSocket server

**Example:**
```javascript
import { MockWebSocket, MockWebSocketServer } from '../mocks/mockWebSocket.js';

const server = new MockWebSocketServer({ port: 3002 });
const client = server.simulateConnection();

// Simulate client message
client.simulateMessage({ type: 'ping', id: 'test_1' });

// Verify server response
expect(client.send).toHaveBeenCalled();
```

## Test Utilities

### Timing Utilities

```javascript
import { wait, waitFor, waitForMockCall } from '../utils/testHelpers.js';

// Wait fixed time
await wait(100);

// Wait for condition (with timeout)
await waitFor(() => server.isReady, 5000);

// Wait for mock to be called
await waitForMockCall(mockFunction, 3000);
```

### Assertion Helpers

```javascript
import {
  assertValidJSON,
  assertMatchesSchema,
  assertWebSocketMessage,
  assertToolSuccess
} from '../utils/testHelpers.js';

// Validate JSON string
assertValidJSON('{"type": "test"}');

// Validate object schema
assertMatchesSchema(obj, { name: 'string', count: 'number' });

// Validate WebSocket message
assertWebSocketMessage(message, 'chat_message_response');

// Validate tool result
assertToolSuccess(result);
```

### Mock Helpers

```javascript
import {
  createConsoleSpy,
  mockProcessExit,
  suppressConsole
} from '../utils/testHelpers.js';

// Spy on console methods
const console = createConsoleSpy();
// ... test code ...
console.restore();

// Mock process.exit
const exit = mockProcessExit();
// ... test code ...
exit.restore();

// Suppress all console output
const restore = suppressConsole();
// ... test code ...
restore();
```

## Coverage Requirements

### Target Metrics

The project enforces minimum coverage thresholds:

- **Lines**: 80%
- **Functions**: 80%
- **Branches**: 80%
- **Statements**: 80%

### Viewing Coverage

After running `npm run test:coverage`:

1. **Terminal Output**: Summary statistics
2. **HTML Report**: Open `coverage/index.html` in browser for detailed visualization
3. **Line-by-Line**: See exactly which lines are covered/uncovered

### Excluded from Coverage

- `node_modules/`
- Test files (`*.test.js`, `*.spec.js`)
- Configuration files (`vitest.config.js`)
- Mock implementations

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Generate coverage
        run: npm run test:coverage

      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
```

### Pre-commit Hook

Add to `.git/hooks/pre-commit`:

```bash
#!/bin/bash
npm test
if [ $? -ne 0 ]; then
  echo "Tests failed. Commit aborted."
  exit 1
fi
```

## Troubleshooting

### Tests Fail with "Module not found"

**Cause**: ES modules import issues

**Solution**: Ensure all imports use `.js` extension:
```javascript
// Correct
import { Component } from './component.js';

// Incorrect
import { Component } from './component';
```

### Mock not working

**Cause**: Mock setup timing issue

**Solution**: Use `vi.mock()` at top level before imports:
```javascript
vi.mock('./module.js', () => ({ ... }));

import { Component } from './module.js'; // Will use mock
```

### Timeout errors

**Cause**: Async operation taking too long

**Solution**: Increase timeout in test or config:
```javascript
it('slow test', async () => {
  // ...
}, 30000); // 30 second timeout
```

### Tests pass individually but fail together

**Cause**: Shared state between tests

**Solution**: Ensure proper cleanup in `afterEach`:
```javascript
afterEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  // Clean up any global state
});
```

### Coverage not reaching threshold

**Cause**: Untested code paths

**Solution**:
1. Run `npm run test:coverage`
2. Open `coverage/index.html`
3. Click through files to see uncovered lines (highlighted in red)
4. Write tests for uncovered code paths

### Process doesn't exit after tests

**Cause**: Open handles (servers, connections)

**Solution**: Ensure cleanup in `afterEach` or `afterAll`:
```javascript
afterEach(async () => {
  if (server) {
    await server.shutdown();
  }
});
```

## Best Practices

### 1. Test Isolation

Each test should be independent:

```javascript
✅ Good
beforeEach(() => {
  component = new Component();
});

❌ Bad
const component = new Component(); // Shared across tests
```

### 2. Descriptive Names

Use clear, descriptive test names:

```javascript
✅ Good
it('should return error when API key is missing', () => { ... });

❌ Bad
it('test 1', () => { ... });
```

### 3. AAA Pattern

Structure tests with Arrange, Act, Assert:

```javascript
it('should process message', async () => {
  // Arrange
  const message = { type: 'test', data: 'hello' };

  // Act
  const result = await handler(message);

  // Assert
  expect(result).toEqual(expected);
});
```

### 4. Test One Thing

Each test should verify one specific behavior:

```javascript
✅ Good
it('should connect to MCP server', async () => {
  await client.connect();
  expect(client.isConnected()).toBe(true);
});

it('should load tools after connection', async () => {
  await client.connect();
  expect(client.getTools().length).toBeGreaterThan(0);
});

❌ Bad
it('should connect and load tools and execute', async () => {
  // Testing too many things
});
```

### 5. Mock at Boundaries

Mock external dependencies, not internal modules:

```javascript
✅ Good
vi.mock('@anthropic-ai/sdk'); // External API
vi.mock('ws'); // External library

❌ Bad (usually)
vi.mock('../internalModule.js'); // Internal code (test it directly instead)
```

## Contributing to Tests

When adding new features:

1. **Write tests first** (TDD approach)
2. **Ensure >80% coverage** for new code
3. **Add integration tests** for complete flows
4. **Update fixtures** if adding new message types
5. **Document mock behavior** if adding new mocks

---

**Need Help?** Check the existing tests in `tests/unit/` and `tests/integration/` for examples of every testing pattern used in this project.

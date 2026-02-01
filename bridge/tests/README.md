# Bridge Server Test Suite

Comprehensive test suite for the LLM DAW Bridge Server with unit and integration tests.

## Quick Reference

```bash
# Run all tests
npm test

# Watch mode (development)
npm run test:watch

# Coverage report
npm run test:coverage

# Visual UI
npm run test:ui
```

## Test Categories

### Unit Tests (`tests/unit/`)

Individual component testing in isolation:

- **websocketServer.test.js** - WebSocket connection handling, message routing
- **claudeController.test.js** - Claude API integration, tool execution, conversation management
- **mcpClient.test.js** - MCP connection, tool discovery, tool execution
- **server.test.js** - Server initialization, HTTP API, component orchestration

### Integration Tests (`tests/integration/`)

- **fullFlow.test.js** - Complete end-to-end message flows

### Supporting Files

- **setup.js** - Global test configuration
- **mocks/** - Mock implementations for external dependencies
- **fixtures/** - Test data and message templates
- **utils/** - Test helper functions

## Test Coverage

Current test coverage across all components:

- ✅ WebSocket Server: Connection lifecycle, message handling, error scenarios
- ✅ Claude Controller: Conversation management, tool use, API integration
- ✅ MCP Client: Connection, tool discovery, execution
- ✅ Bridge Server: Initialization, shutdown, HTTP API, WebSocket handlers
- ✅ Integration: Full message flows, error recovery, concurrent clients

## Mock Architecture

### Why Mocks?

Tests run **without** requiring:
- Actual Reaper installation
- Claude API keys or internet connection
- Real MCP server processes

This enables:
- Fast test execution (no network calls)
- Reliable tests (no external dependencies)
- Parallel test execution
- Offline development

### Available Mocks

1. **MockMCPClient** - Simulates Reaper MCP server
2. **MockAnthropicClient** - Simulates Claude API
3. **MockWebSocket** - Simulates WebSocket clients

See [TESTING.md](../TESTING.md) for detailed mock documentation.

## Writing New Tests

### 1. Choose Test Type

- **Unit test**: Testing single component → `tests/unit/`
- **Integration test**: Testing complete flow → `tests/integration/`

### 2. Use Template

```javascript
import { describe, it, expect, beforeEach } from 'vitest';
import { YourComponent } from '../../src/yourComponent.js';
import { MockDependency } from '../mocks/mockDependency.js';

describe('YourComponent', () => {
  let component;
  let mockDep;

  beforeEach(() => {
    mockDep = MockDependency.createDefaultMock();
    component = new YourComponent(mockDep);
  });

  describe('Feature Name', () => {
    it('should do specific thing', async () => {
      // Arrange
      const input = 'test';

      // Act
      const result = await component.method(input);

      // Assert
      expect(result).toBe('expected');
    });
  });
});
```

### 3. Add Test Data

If testing new message types or tools, add to fixtures:

- `fixtures/messages.js` - Message templates
- `fixtures/tools.js` - Tool definitions

### 4. Run and Verify

```bash
# Run your new test
npx vitest run path/to/your.test.js

# Check coverage
npm run test:coverage
```

## Common Test Patterns

### Testing Async Functions

```javascript
it('should handle async operations', async () => {
  await expect(asyncFunction()).resolves.toEqual(expected);
});
```

### Testing Errors

```javascript
it('should handle errors', async () => {
  mockDep.method.mockRejectedValue(new Error('Failed'));
  await expect(component.method()).rejects.toThrow('Failed');
});
```

### Testing WebSocket Messages

```javascript
it('should process WebSocket message', async () => {
  const message = chatMessage('Test');
  mockClient.simulateMessage(message);

  await wait(50);

  expect(mockClient.send).toHaveBeenCalled();
});
```

### Verifying Mock Calls

```javascript
it('should call MCP tool', async () => {
  await controller.execute('set_tempo', { bpm: 120 });

  expect(mockMCP.callTool).toHaveBeenCalledWith('set_tempo', { bpm: 120 });
});
```

## Debugging Tests

### Enable Console Output

Edit `setup.js` to see console logs during tests:

```javascript
// Comment out these lines:
// vi.spyOn(console, 'log').mockImplementation(() => {});
// vi.spyOn(console, 'error').mockImplementation(() => {});
```

### Run Single Test

```bash
npx vitest run -t "specific test name"
```

### Use Vitest UI

```bash
npm run test:ui
```

Opens browser with interactive test runner showing:
- Test execution flow
- Console output
- Error details
- Code coverage

### Debug in VS Code

Add to `.vscode/launch.json`:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Debug Tests",
  "runtimeExecutable": "npm",
  "runtimeArgs": ["run", "test"],
  "console": "integratedTerminal"
}
```

## Continuous Integration

Tests are designed to run in CI/CD pipelines:

- No external dependencies required
- Consistent, deterministic results
- Fast execution (< 10 seconds for full suite)
- Code coverage reports for tracking quality

See [TESTING.md](../TESTING.md) for CI/CD configuration examples.

## Performance

Test suite is optimized for speed:

- **Parallel execution** - Tests run concurrently
- **Mocked I/O** - No network or file system calls
- **Minimal setup** - Each test reuses mock instances

Expected execution time:
- Unit tests: ~2-3 seconds
- Integration tests: ~3-5 seconds
- Full suite with coverage: ~8-10 seconds

## Maintenance

### Keeping Tests Updated

When modifying source code:

1. **Update affected tests** - Ensure tests reflect new behavior
2. **Add new tests** - Cover new code paths
3. **Update fixtures** - If message formats change
4. **Check coverage** - Ensure >80% maintained

### Mock Maintenance

When external APIs change:

1. Update mock implementations in `mocks/`
2. Verify mock behavior matches real API
3. Update test expectations if needed

## Getting Help

- **Examples**: See existing tests in `unit/` and `integration/`
- **Documentation**: Read [TESTING.md](../TESTING.md)
- **Vitest Docs**: https://vitest.dev/
- **Common Issues**: Check troubleshooting section in TESTING.md

## Test Statistics

```
Total Test Files: 5
Total Tests: ~150+
Code Coverage: >80%
Execution Time: ~8-10 seconds
```

---

**Happy Testing!** 🧪

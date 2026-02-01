/**
 * Mock Anthropic SDK
 * Simulates Claude API responses for testing
 */

import { vi } from 'vitest';

export class MockAnthropicClient {
  constructor(config) {
    this.apiKey = config.apiKey;
    this.messages = {
      create: vi.fn()
    };
  }

  // Configure default mock behavior
  static createDefaultMock() {
    const mock = new MockAnthropicClient({ apiKey: 'test-key' });

    // Default response: simple text response
    mock.messages.create.mockResolvedValue({
      id: 'msg_test123',
      type: 'message',
      role: 'assistant',
      content: [
        {
          type: 'text',
          text: 'This is a test response from Claude.'
        }
      ],
      model: 'claude-sonnet-4-5-20250929',
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: {
        input_tokens: 100,
        output_tokens: 50
      }
    });

    return mock;
  }

  // Create mock with tool use response
  static createToolUseMock(toolName, toolInput, toolResult) {
    const mock = new MockAnthropicClient({ apiKey: 'test-key' });

    // First response: tool use
    const toolUseResponse = {
      id: 'msg_tool_use',
      type: 'message',
      role: 'assistant',
      content: [
        {
          type: 'text',
          text: `I'll use the ${toolName} tool.`
        },
        {
          type: 'tool_use',
          id: 'tool_123',
          name: toolName,
          input: toolInput
        }
      ],
      model: 'claude-sonnet-4-5-20250929',
      stop_reason: 'tool_use',
      usage: { input_tokens: 100, output_tokens: 50 }
    };

    // Second response: after tool execution
    const finalResponse = {
      id: 'msg_final',
      type: 'message',
      role: 'assistant',
      content: [
        {
          type: 'text',
          text: 'Tool executed successfully. Here are the results.'
        }
      ],
      model: 'claude-sonnet-4-5-20250929',
      stop_reason: 'end_turn',
      usage: { input_tokens: 150, output_tokens: 75 }
    };

    // Mock returns tool use first, then final response
    mock.messages.create
      .mockResolvedValueOnce(toolUseResponse)
      .mockResolvedValueOnce(finalResponse);

    return mock;
  }

  // Create mock with error
  static createErrorMock(errorMessage) {
    const mock = new MockAnthropicClient({ apiKey: 'test-key' });
    mock.messages.create.mockRejectedValue(new Error(errorMessage));
    return mock;
  }

  // Create mock with multiple tool uses
  static createMultipleToolUseMock(tools) {
    const mock = new MockAnthropicClient({ apiKey: 'test-key' });

    const toolUseBlocks = tools.map((tool, index) => ({
      type: 'tool_use',
      id: `tool_${index}`,
      name: tool.name,
      input: tool.input
    }));

    const toolUseResponse = {
      id: 'msg_multi_tool',
      type: 'message',
      role: 'assistant',
      content: [
        { type: 'text', text: 'Executing multiple tools.' },
        ...toolUseBlocks
      ],
      model: 'claude-sonnet-4-5-20250929',
      stop_reason: 'tool_use',
      usage: { input_tokens: 100, output_tokens: 50 }
    };

    const finalResponse = {
      id: 'msg_final',
      type: 'message',
      role: 'assistant',
      content: [
        { type: 'text', text: 'All tools executed successfully.' }
      ],
      model: 'claude-sonnet-4-5-20250929',
      stop_reason: 'end_turn',
      usage: { input_tokens: 200, output_tokens: 100 }
    };

    mock.messages.create
      .mockResolvedValueOnce(toolUseResponse)
      .mockResolvedValueOnce(finalResponse);

    return mock;
  }
}

// Factory function for vi.mock
export default function Anthropic(config) {
  return new MockAnthropicClient(config);
}

Anthropic.MockAnthropicClient = MockAnthropicClient;

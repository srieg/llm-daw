/**
 * Unit Tests for Claude Controller
 * Tests conversation management, tool execution, and API integration
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ClaudeController } from '../../src/claudeController.js';
import { MockAnthropicClient } from '../mocks/mockAnthropicSDK.js';
import { MockMCPClient } from '../mocks/mockMCPClient.js';
import { defaultToolsList } from '../fixtures/tools.js';

// Mock Anthropic SDK
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: vi.fn((config) => new MockAnthropicClient(config))
  };
});

describe('ClaudeController', () => {
  let controller;
  let mockMCPClient;
  let mockAnthropicClient;
  const testApiKey = 'test-api-key-12345';

  beforeEach(() => {
    // Create mock MCP client
    mockMCPClient = MockMCPClient.createDefaultMock();

    // Create controller (this will create MockAnthropicClient internally)
    controller = new ClaudeController(testApiKey, mockMCPClient);

    // Get reference to the mocked Anthropic client
    mockAnthropicClient = controller.anthropic;
  });

  describe('Initialization', () => {
    it('should initialize with API key', () => {
      expect(controller.anthropic).toBeDefined();
      expect(controller.anthropic.apiKey).toBe(testApiKey);
    });

    it('should store MCP client reference', () => {
      expect(controller.mcpClient).toBe(mockMCPClient);
    });

    it('should initialize empty conversation history', () => {
      expect(controller.conversationHistory).toEqual([]);
    });

    it('should build system prompt', () => {
      expect(controller.systemPrompt).toBeDefined();
      expect(controller.systemPrompt).toContain('music producer');
      expect(controller.systemPrompt).toContain('Reaper DAW');
    });
  });

  describe('System Prompt', () => {
    it('should include tempo guidelines', () => {
      expect(controller.systemPrompt).toContain('Tempo Ranges');
      expect(controller.systemPrompt).toContain('BPM');
    });

    it('should include scale information', () => {
      expect(controller.systemPrompt).toContain('Common Scales');
      expect(controller.systemPrompt).toContain('C Major');
    });

    it('should include drum mapping', () => {
      expect(controller.systemPrompt).toContain('Drum Mapping');
      expect(controller.systemPrompt).toContain('MIDI');
    });

    it('should include mixing guidelines', () => {
      expect(controller.systemPrompt).toContain('Mixing Best Practices');
    });

    it('should include workflow instructions', () => {
      expect(controller.systemPrompt).toContain('WORKFLOW');
    });
  });

  describe('Simple Message Handling', () => {
    beforeEach(() => {
      mockAnthropicClient.messages.create.mockResolvedValue({
        id: 'msg_test',
        content: [{ type: 'text', text: 'I can help you create music!' }],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'end_turn',
        usage: { input_tokens: 50, output_tokens: 25 }
      });
    });

    it('should send message to Claude', async () => {
      const userMessage = 'Create a lofi beat';

      await controller.sendMessage(userMessage);

      expect(mockAnthropicClient.messages.create).toHaveBeenCalled();
    });

    it('should add user message to history', async () => {
      const userMessage = 'Create a lofi beat';

      await controller.sendMessage(userMessage);

      expect(controller.conversationHistory).toContainEqual({
        role: 'user',
        content: userMessage
      });
    });

    it('should include system prompt in API call', async () => {
      await controller.sendMessage('Test message');

      const apiCall = mockAnthropicClient.messages.create.mock.calls[0][0];
      expect(apiCall.system).toBe(controller.systemPrompt);
    });

    it('should include available tools in API call', async () => {
      await controller.sendMessage('Test message');

      const apiCall = mockAnthropicClient.messages.create.mock.calls[0][0];
      expect(apiCall.tools).toBeDefined();
      expect(Array.isArray(apiCall.tools)).toBe(true);
      expect(apiCall.tools.length).toBeGreaterThan(0);
    });

    it('should return text response', async () => {
      const response = await controller.sendMessage('Hello');

      expect(response).toHaveProperty('text');
      expect(response.text).toBe('I can help you create music!');
    });

    it('should return usage statistics', async () => {
      const response = await controller.sendMessage('Hello');

      expect(response).toHaveProperty('usage');
      expect(response.usage).toHaveProperty('input_tokens');
      expect(response.usage).toHaveProperty('output_tokens');
    });

    it('should return model name', async () => {
      const response = await controller.sendMessage('Hello');

      expect(response).toHaveProperty('model');
      expect(response.model).toBe('claude-sonnet-4-5-20250929');
    });

    it('should add assistant response to history', async () => {
      await controller.sendMessage('Test');

      const assistantMessages = controller.conversationHistory.filter(
        msg => msg.role === 'assistant'
      );

      expect(assistantMessages.length).toBeGreaterThan(0);
    });
  });

  describe('Tool Use Handling', () => {
    beforeEach(() => {
      // Mock tool use response
      const toolUseResponse = {
        id: 'msg_tool_use',
        content: [
          { type: 'text', text: "I'll set the tempo." },
          {
            type: 'tool_use',
            id: 'tool_123',
            name: 'set_tempo',
            input: { bpm: 120 }
          }
        ],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'tool_use',
        usage: { input_tokens: 100, output_tokens: 50 }
      };

      // Mock final response after tool execution
      const finalResponse = {
        id: 'msg_final',
        content: [
          { type: 'text', text: 'Tempo set to 120 BPM successfully!' }
        ],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'end_turn',
        usage: { input_tokens: 150, output_tokens: 75 }
      };

      mockAnthropicClient.messages.create
        .mockResolvedValueOnce(toolUseResponse)
        .mockResolvedValueOnce(finalResponse);
    });

    it('should detect tool use stop reason', async () => {
      await controller.sendMessage('Set tempo to 120 BPM');

      // Should have called API twice (tool use + follow-up)
      expect(mockAnthropicClient.messages.create).toHaveBeenCalledTimes(2);
    });

    it('should execute tools via MCP client', async () => {
      await controller.sendMessage('Set tempo to 120 BPM');

      expect(mockMCPClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 120
      });
    });

    it('should add tool results to conversation history', async () => {
      await controller.sendMessage('Set tempo to 120 BPM');

      const toolResultMessages = controller.conversationHistory.filter(
        msg => msg.role === 'user' && Array.isArray(msg.content)
      );

      expect(toolResultMessages.length).toBeGreaterThan(0);

      const toolResult = toolResultMessages[0].content[0];
      expect(toolResult.type).toBe('tool_result');
      expect(toolResult.tool_use_id).toBe('tool_123');
    });

    it('should continue conversation after tool execution', async () => {
      const response = await controller.sendMessage('Set tempo to 120 BPM');

      expect(response.text).toContain('successfully');
    });

    it('should handle tool execution errors', async () => {
      // Mock tool failure
      mockMCPClient.callTool.mockRejectedValue(new Error('Tool execution failed'));

      const response = await controller.sendMessage('Set tempo to 120 BPM');

      // Should still return a response (error handling)
      expect(response).toHaveProperty('text');
    });
  });

  describe('Multiple Tool Use', () => {
    beforeEach(() => {
      const multiToolResponse = {
        id: 'msg_multi_tool',
        content: [
          { type: 'text', text: "I'll create a track and set the tempo." },
          {
            type: 'tool_use',
            id: 'tool_1',
            name: 'create_track',
            input: { name: 'Drums' }
          },
          {
            type: 'tool_use',
            id: 'tool_2',
            name: 'set_tempo',
            input: { bpm: 85 }
          }
        ],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'tool_use',
        usage: { input_tokens: 100, output_tokens: 50 }
      };

      const finalResponse = {
        id: 'msg_final',
        content: [{ type: 'text', text: 'All set up!' }],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'end_turn',
        usage: { input_tokens: 200, output_tokens: 100 }
      };

      mockAnthropicClient.messages.create
        .mockResolvedValueOnce(multiToolResponse)
        .mockResolvedValueOnce(finalResponse);
    });

    it('should execute multiple tools in sequence', async () => {
      await controller.sendMessage('Create a drum track at 85 BPM');

      expect(mockMCPClient.callTool).toHaveBeenCalledTimes(2);
      expect(mockMCPClient.callTool).toHaveBeenCalledWith('create_track', {
        name: 'Drums'
      });
      expect(mockMCPClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 85
      });
    });

    it('should add all tool results to history', async () => {
      await controller.sendMessage('Create a drum track at 85 BPM');

      const toolResultMessages = controller.conversationHistory.filter(
        msg => msg.role === 'user' && Array.isArray(msg.content)
      );

      expect(toolResultMessages.length).toBeGreaterThan(0);

      const toolResults = toolResultMessages[0].content;
      expect(toolResults.length).toBe(2);
      expect(toolResults[0].type).toBe('tool_result');
      expect(toolResults[1].type).toBe('tool_result');
    });
  });

  describe('Conversation History', () => {
    it('should maintain conversation context', async () => {
      mockAnthropicClient.messages.create.mockResolvedValue({
        id: 'msg_1',
        content: [{ type: 'text', text: 'Response 1' }],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'end_turn',
        usage: { input_tokens: 50, output_tokens: 25 }
      });

      await controller.sendMessage('First message');
      await controller.sendMessage('Second message');

      expect(controller.conversationHistory.length).toBe(4);
      expect(controller.conversationHistory[0].content).toBe('First message');
      expect(controller.conversationHistory[2].content).toBe('Second message');
    });

    it('should clear history', () => {
      controller.conversationHistory = [
        { role: 'user', content: 'Test' },
        { role: 'assistant', content: [{ type: 'text', text: 'Response' }] }
      ];

      controller.clearHistory();

      expect(controller.conversationHistory).toEqual([]);
    });

    it('should return conversation history', () => {
      const testHistory = [
        { role: 'user', content: 'Test' },
        { role: 'assistant', content: [{ type: 'text', text: 'Response' }] }
      ];

      controller.conversationHistory = testHistory;

      expect(controller.getHistory()).toEqual(testHistory);
    });
  });

  describe('Error Handling', () => {
    it('should throw error on API failure', async () => {
      mockAnthropicClient.messages.create.mockRejectedValue(
        new Error('API Error')
      );

      await expect(controller.sendMessage('Test')).rejects.toThrow('API Error');
    });

    it('should handle missing response content', async () => {
      mockAnthropicClient.messages.create.mockResolvedValue({
        id: 'msg_test',
        content: [],
        model: 'claude-sonnet-4-5-20250929',
        stop_reason: 'end_turn',
        usage: { input_tokens: 50, output_tokens: 0 }
      });

      const response = await controller.sendMessage('Test');

      expect(response.text).toBe('');
    });

    it('should handle tool execution failure gracefully', async () => {
      const toolUseResponse = {
        id: 'msg_tool',
        content: [
          {
            type: 'tool_use',
            id: 'tool_fail',
            name: 'failing_tool',
            input: {}
          }
        ],
        stop_reason: 'tool_use',
        usage: { input_tokens: 100, output_tokens: 50 }
      };

      const recoveryResponse = {
        id: 'msg_recovery',
        content: [{ type: 'text', text: 'Tool failed, but recovering' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 150, output_tokens: 75 }
      };

      mockAnthropicClient.messages.create
        .mockResolvedValueOnce(toolUseResponse)
        .mockResolvedValueOnce(recoveryResponse);

      mockMCPClient.callTool.mockRejectedValue(new Error('Tool failed'));

      const response = await controller.sendMessage('Test');

      expect(response).toHaveProperty('text');

      // Should have tool result with error
      const toolResultMessages = controller.conversationHistory.filter(
        msg => msg.role === 'user' && Array.isArray(msg.content)
      );

      const toolResult = toolResultMessages[0].content[0];
      expect(toolResult.is_error).toBe(true);
    });
  });

  describe('MCP Integration', () => {
    it('should get tools from MCP client', async () => {
      await controller.sendMessage('Test');

      expect(mockMCPClient.getClaudeTools).toHaveBeenCalled();
    });

    it('should pass tools in Claude-compatible format', async () => {
      await controller.sendMessage('Test');

      const apiCall = mockAnthropicClient.messages.create.mock.calls[0][0];

      apiCall.tools.forEach(tool => {
        expect(tool).toHaveProperty('name');
        expect(tool).toHaveProperty('description');
        expect(tool).toHaveProperty('input_schema');
      });
    });
  });
});

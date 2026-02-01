/**
 * Integration Tests for Full Message Flow
 * Tests complete end-to-end scenarios: WebSocket → Claude → MCP → Response
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MockMCPClient } from '../mocks/mockMCPClient.js';
import { MockAnthropicClient } from '../mocks/mockAnthropicSDK.js';
import { MockWebSocket } from '../mocks/mockWebSocket.js';
import { wait, waitForMockCall } from '../utils/testHelpers.js';

// Mock all external dependencies
vi.mock('../../src/mcpClient.js', () => ({
  ReaperMCPClient: vi.fn().mockImplementation(() => MockMCPClient.createDefaultMock())
}));

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn((config) => new MockAnthropicClient(config))
}));

vi.mock('ws', async () => {
  const mocks = await import('../mocks/mockWebSocket.js');
  return {
    WebSocketServer: mocks.MockWebSocketServer
  };
});

let BridgeServer;

describe('Integration: Full Message Flow', () => {
  let server;
  let mockClient;

  beforeEach(async () => {
    vi.resetModules();

    process.env.ANTHROPIC_API_KEY = 'test-api-key';
    process.env.REAPER_MCP_PATH = '/test/path';
    process.env.PORT = '3001';
    process.env.WS_PORT = '3002';

    const serverModule = await import('../../src/server.js');
    BridgeServer = serverModule.default;

    server = new BridgeServer();
    await server.initialize();

    mockClient = server.wsServer.wss.simulateConnection();
    mockClient.send.mockClear();
  });

  afterEach(async () => {
    if (server?.httpServer) {
      await new Promise(resolve => server.httpServer.close(resolve));
    }
    if (server?.wsServer) {
      server.wsServer.stop();
    }
    vi.clearAllMocks();
  });

  describe('Simple Chat Flow', () => {
    it('should process chat message end-to-end', async () => {
      const message = {
        type: 'chat_message',
        id: 'test_msg_1',
        data: { text: 'Hello, create a beat' }
      };

      mockClient.simulateMessage(message);

      await wait(100);

      // Verify processing acknowledgment sent
      const processingMsg = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_processing');

      expect(processingMsg).toBeDefined();

      // Verify response sent
      const response = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response');

      expect(response).toBeDefined();
      expect(response.success).toBe(true);
      expect(response.data).toHaveProperty('text');
      expect(response.data).toHaveProperty('usage');
      expect(response.data).toHaveProperty('model');
    });

    it('should maintain conversation context across messages', async () => {
      // First message
      const msg1 = {
        type: 'chat_message',
        id: 'msg_1',
        data: { text: 'Set tempo to 120 BPM' }
      };

      mockClient.simulateMessage(msg1);
      await wait(100);

      // Second message
      const msg2 = {
        type: 'chat_message',
        id: 'msg_2',
        data: { text: 'Now add a kick drum' }
      };

      mockClient.simulateMessage(msg2);
      await wait(100);

      // Get conversation history
      const historyMsg = {
        type: 'get_history',
        id: 'history_1'
      };

      mockClient.simulateMessage(historyMsg);
      await wait(100);

      const historyResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'get_history_response');

      expect(historyResponse).toBeDefined();
      expect(historyResponse.data.history.length).toBeGreaterThan(0);

      // Should contain both user messages
      const userMessages = historyResponse.data.history
        .filter(msg => msg.role === 'user' && typeof msg.content === 'string');

      expect(userMessages.length).toBe(2);
    });
  });

  describe('Tool Execution Flow', () => {
    beforeEach(() => {
      // Mock Claude to use tools
      const anthropicClient = server.claudeController.anthropic;

      const toolUseResponse = {
        id: 'msg_tool',
        content: [
          { type: 'text', text: "I'll set the tempo." },
          {
            type: 'tool_use',
            id: 'tool_123',
            name: 'set_tempo',
            input: { bpm: 120 }
          }
        ],
        stop_reason: 'tool_use',
        usage: { input_tokens: 100, output_tokens: 50 }
      };

      const finalResponse = {
        id: 'msg_final',
        content: [
          { type: 'text', text: 'Tempo set to 120 BPM successfully!' }
        ],
        stop_reason: 'end_turn',
        usage: { input_tokens: 150, output_tokens: 75 }
      };

      anthropicClient.messages.create
        .mockResolvedValueOnce(toolUseResponse)
        .mockResolvedValueOnce(finalResponse);
    });

    it('should execute complete tool use flow', async () => {
      const message = {
        type: 'chat_message',
        id: 'tool_msg_1',
        data: { text: 'Set tempo to 120 BPM' }
      };

      mockClient.simulateMessage(message);
      await wait(200);

      // Verify MCP tool was called
      expect(server.mcpClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 120
      });

      // Verify final response contains tool execution result
      const response = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response');

      expect(response).toBeDefined();
      expect(response.success).toBe(true);
      expect(response.data.text).toContain('successfully');
    });

    it('should handle tool execution errors gracefully', async () => {
      // Make tool fail
      server.mcpClient.callTool.mockRejectedValueOnce(
        new Error('Tool execution failed')
      );

      const message = {
        type: 'chat_message',
        id: 'tool_fail_1',
        data: { text: 'Set tempo to 120 BPM' }
      };

      mockClient.simulateMessage(message);
      await wait(200);

      // Should still return response (error handled)
      const response = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response');

      expect(response).toBeDefined();
    });
  });

  describe('Multiple Tool Execution Flow', () => {
    beforeEach(() => {
      const anthropicClient = server.claudeController.anthropic;

      const multiToolResponse = {
        id: 'msg_multi',
        content: [
          { type: 'text', text: "I'll create a track and set tempo." },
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
        stop_reason: 'tool_use',
        usage: { input_tokens: 100, output_tokens: 50 }
      };

      const finalResponse = {
        id: 'msg_final',
        content: [
          { type: 'text', text: 'Track created and tempo set!' }
        ],
        stop_reason: 'end_turn',
        usage: { input_tokens: 200, output_tokens: 100 }
      };

      anthropicClient.messages.create
        .mockResolvedValueOnce(multiToolResponse)
        .mockResolvedValueOnce(finalResponse);
    });

    it('should execute multiple tools in sequence', async () => {
      const message = {
        type: 'chat_message',
        id: 'multi_tool_1',
        data: { text: 'Create a drum track at 85 BPM' }
      };

      mockClient.simulateMessage(message);
      await wait(200);

      // Verify both tools were called
      expect(server.mcpClient.callTool).toHaveBeenCalledWith('create_track', {
        name: 'Drums'
      });
      expect(server.mcpClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 85
      });
      expect(server.mcpClient.callTool).toHaveBeenCalledTimes(2);

      // Verify final response
      const response = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response');

      expect(response).toBeDefined();
      expect(response.success).toBe(true);
    });
  });

  describe('Direct Tool Execution', () => {
    it('should execute tool directly without Claude', async () => {
      const message = {
        type: 'execute_tool',
        id: 'direct_tool_1',
        data: {
          toolName: 'set_tempo',
          args: { bpm: 140 }
        }
      };

      mockClient.simulateMessage(message);
      await wait(100);

      // Verify MCP tool was called directly
      expect(server.mcpClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 140
      });

      // Verify response
      const response = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'execute_tool_response');

      expect(response).toBeDefined();
      expect(response.success).toBe(true);
    });
  });

  describe('Error Recovery', () => {
    it('should recover from Claude API errors', async () => {
      // Make Claude fail first time
      const anthropicClient = server.claudeController.anthropic;
      anthropicClient.messages.create
        .mockRejectedValueOnce(new Error('API Error'))
        .mockResolvedValueOnce({
          id: 'msg_recovery',
          content: [{ type: 'text', text: 'Recovered' }],
          stop_reason: 'end_turn',
          usage: { input_tokens: 50, output_tokens: 25 }
        });

      // First message fails
      const msg1 = {
        type: 'chat_message',
        id: 'error_msg_1',
        data: { text: 'Test' }
      };

      mockClient.simulateMessage(msg1);
      await wait(100);

      const errorResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response' && !msg.success);

      expect(errorResponse).toBeDefined();

      // Second message succeeds
      mockClient.send.mockClear();

      const msg2 = {
        type: 'chat_message',
        id: 'recovery_msg_1',
        data: { text: 'Test again' }
      };

      mockClient.simulateMessage(msg2);
      await wait(100);

      const successResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'chat_message_response' && msg.success);

      expect(successResponse).toBeDefined();
    });

    it('should recover from MCP disconnection', async () => {
      // Simulate MCP disconnect
      server.mcpClient.connected = false;
      server.mcpClient.isConnected.mockReturnValue(false);

      const pingMsg = {
        type: 'ping',
        id: 'ping_1'
      };

      mockClient.simulateMessage(pingMsg);
      await wait(100);

      const pingResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'ping_response');

      expect(pingResponse).toBeDefined();
      expect(pingResponse.data.mcpConnected).toBe(false);
    });
  });

  describe('Concurrent Client Handling', () => {
    it('should handle multiple clients simultaneously', async () => {
      const client2 = server.wsServer.wss.simulateConnection();
      const client3 = server.wsServer.wss.simulateConnection();

      mockClient.send.mockClear();
      client2.send.mockClear();
      client3.send.mockClear();

      // Each client sends a message
      mockClient.simulateMessage({
        type: 'chat_message',
        id: 'client1_msg',
        data: { text: 'Client 1' }
      });

      client2.simulateMessage({
        type: 'chat_message',
        id: 'client2_msg',
        data: { text: 'Client 2' }
      });

      client3.simulateMessage({
        type: 'get_tools',
        id: 'client3_msg'
      });

      await wait(150);

      // Each client should receive their response
      expect(mockClient.send.mock.calls.length).toBeGreaterThan(0);
      expect(client2.send.mock.calls.length).toBeGreaterThan(0);
      expect(client3.send.mock.calls.length).toBeGreaterThan(0);
    });
  });

  describe('History Management Flow', () => {
    it('should manage conversation history correctly', async () => {
      // Send message
      mockClient.simulateMessage({
        type: 'chat_message',
        id: 'history_msg_1',
        data: { text: 'Test message' }
      });

      await wait(100);

      // Get history
      mockClient.send.mockClear();

      mockClient.simulateMessage({
        type: 'get_history',
        id: 'get_hist_1'
      });

      await wait(50);

      const historyResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'get_history_response');

      expect(historyResponse).toBeDefined();
      expect(historyResponse.data.history.length).toBeGreaterThan(0);

      // Clear history
      mockClient.send.mockClear();

      mockClient.simulateMessage({
        type: 'clear_history',
        id: 'clear_hist_1'
      });

      await wait(50);

      // Verify cleared
      mockClient.send.mockClear();

      mockClient.simulateMessage({
        type: 'get_history',
        id: 'get_hist_2'
      });

      await wait(50);

      const emptyHistoryResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'get_history_response');

      expect(emptyHistoryResponse.data.history).toEqual([]);
    });
  });

  describe('Connection Lifecycle', () => {
    it('should handle client connection and disconnection', () => {
      expect(server.wsServer.getClientCount()).toBe(1);

      const client2 = server.wsServer.wss.simulateConnection();
      expect(server.wsServer.getClientCount()).toBe(2);

      mockClient.simulateClose();
      expect(server.wsServer.getClientCount()).toBe(1);

      client2.simulateClose();
      expect(server.wsServer.getClientCount()).toBe(0);
    });

    it('should clean up resources on client disconnect', () => {
      const clientId = mockClient.clientId;

      expect(server.wsServer.clients.has(mockClient)).toBe(true);

      mockClient.simulateClose();

      expect(server.wsServer.clients.has(mockClient)).toBe(false);
    });
  });

  describe('Message Validation', () => {
    it('should reject malformed messages', async () => {
      mockClient.simulateMessage('not-valid-json{');

      await wait(50);

      const errorResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'error');

      expect(errorResponse).toBeDefined();
    });

    it('should reject unknown message types', async () => {
      mockClient.simulateMessage({
        type: 'unknown_type',
        id: 'unknown_1'
      });

      await wait(50);

      const errorResponse = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .find(msg => msg.type === 'error');

      expect(errorResponse).toBeDefined();
    });
  });
});

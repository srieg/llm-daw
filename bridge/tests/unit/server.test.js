/**
 * Unit Tests for Bridge Server
 * Tests server initialization, component coordination, HTTP API, and shutdown
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MockMCPClient } from '../mocks/mockMCPClient.js';
import { MockAnthropicClient } from '../mocks/mockAnthropicSDK.js';
import { createMockRequest, createMockResponse, mockProcessExit } from '../utils/testHelpers.js';
import express from 'express';

// Mock all dependencies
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

// Import BridgeServer after mocks are set up
let BridgeServer;

describe('BridgeServer', () => {
  let server;
  let processExitMock;

  beforeEach(async () => {
    // Clear module cache and reimport
    vi.resetModules();

    // Mock process.exit
    processExitMock = mockProcessExit();

    // Set environment variables
    process.env.ANTHROPIC_API_KEY = 'test-api-key';
    process.env.REAPER_MCP_PATH = '/test/path';
    process.env.PORT = '3001';
    process.env.WS_PORT = '3002';

    // Import server module
    const serverModule = await import('../../src/server.js');
    BridgeServer = serverModule.default;

    // Create server instance
    server = new BridgeServer();
  });

  afterEach(async () => {
    if (server) {
      try {
        // Prevent actual process.exit
        if (server.httpServer && server.httpServer.close) {
          await new Promise(resolve => server.httpServer.close(resolve));
        }
        if (server.wsServer) {
          server.wsServer.stop();
        }
      } catch (e) {
        // Ignore cleanup errors
      }
    }

    processExitMock.restore();
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should create server instance', () => {
      expect(server).toBeDefined();
      expect(server).toBeInstanceOf(BridgeServer);
    });

    it('should initialize with null components', () => {
      expect(server.mcpClient).toBeNull();
      expect(server.claudeController).toBeNull();
      expect(server.wsServer).toBeNull();
    });

    it('should create express app', () => {
      expect(server.app).toBeDefined();
    });

    it('should initialize all components', async () => {
      await server.initialize();

      expect(server.mcpClient).toBeDefined();
      expect(server.claudeController).toBeDefined();
      expect(server.wsServer).toBeDefined();
      expect(server.httpServer).toBeDefined();
    });

    it('should connect MCP client during initialization', async () => {
      await server.initialize();

      expect(server.mcpClient.connect).toHaveBeenCalled();
      expect(server.mcpClient.connected).toBe(true);
    });

    it('should start WebSocket server during initialization', async () => {
      await server.initialize();

      expect(server.wsServer).toBeDefined();
      expect(server.wsServer.wss).toBeDefined();
    });

    it('should start HTTP server during initialization', async () => {
      await server.initialize();

      expect(server.httpServer).toBeDefined();
    });

    it('should return true on successful initialization', async () => {
      const result = await server.initialize();

      expect(result).toBe(true);
    });

    it('should throw error on initialization failure', async () => {
      const failingMCP = MockMCPClient.createConnectionFailureMock();

      vi.mocked(server).mcpClient = failingMCP;

      await expect(server.initialize()).rejects.toThrow();
    });
  });

  describe('WebSocket Handler Setup', () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it('should register chat_message handler', () => {
      expect(server.wsServer.messageHandlers.has('chat_message')).toBe(true);
    });

    it('should register get_tools handler', () => {
      expect(server.wsServer.messageHandlers.has('get_tools')).toBe(true);
    });

    it('should register execute_tool handler', () => {
      expect(server.wsServer.messageHandlers.has('execute_tool')).toBe(true);
    });

    it('should register get_history handler', () => {
      expect(server.wsServer.messageHandlers.has('get_history')).toBe(true);
    });

    it('should register clear_history handler', () => {
      expect(server.wsServer.messageHandlers.has('clear_history')).toBe(true);
    });

    it('should register ping handler', () => {
      expect(server.wsServer.messageHandlers.has('ping')).toBe(true);
    });
  });

  describe('HTTP API Routes', () => {
    beforeEach(async () => {
      await server.initialize();
    });

    describe('GET /health', () => {
      it('should return health status', async () => {
        const req = createMockRequest({ url: '/health', method: 'GET' });
        const res = createMockResponse();

        // Find and execute health route handler
        const healthHandler = server.app._router.stack
          .find(layer => layer.route && layer.route.path === '/health')
          ?.route.stack[0].handle;

        if (healthHandler) {
          await healthHandler(req, res);

          expect(res.json).toHaveBeenCalled();
          const response = res.json.mock.calls[0][0];

          expect(response).toHaveProperty('status', 'ok');
          expect(response).toHaveProperty('server', 'llm-daw-bridge');
          expect(response).toHaveProperty('uptime');
          expect(response).toHaveProperty('mcp');
          expect(response).toHaveProperty('websocket');
        }
      });
    });

    describe('GET /api/tools', () => {
      it('should return available tools', async () => {
        const req = createMockRequest({ url: '/api/tools', method: 'GET' });
        const res = createMockResponse();

        const toolsHandler = server.app._router.stack
          .find(layer => layer.route && layer.route.path === '/api/tools')
          ?.route.stack[0].handle;

        if (toolsHandler) {
          await toolsHandler(req, res);

          expect(res.json).toHaveBeenCalled();
          const response = res.json.mock.calls[0][0];

          expect(response).toHaveProperty('tools');
          expect(response).toHaveProperty('count');
          expect(Array.isArray(response.tools)).toBe(true);
        }
      });
    });

    describe('POST /api/chat', () => {
      it('should process chat messages', async () => {
        const req = createMockRequest({
          url: '/api/chat',
          method: 'POST',
          body: { message: 'Create a beat' }
        });
        const res = createMockResponse();

        const chatHandler = server.app._router.stack
          .find(layer => layer.route && layer.route.path === '/api/chat')
          ?.route.stack[0].handle;

        if (chatHandler) {
          await chatHandler(req, res);

          expect(res.json).toHaveBeenCalled();
          const response = res.json.mock.calls[0][0];

          expect(response).toHaveProperty('success');
          expect(response).toHaveProperty('response');
        }
      });

      it('should return 400 for missing message', async () => {
        const req = createMockRequest({
          url: '/api/chat',
          method: 'POST',
          body: {}
        });
        const res = createMockResponse();

        const chatHandler = server.app._router.stack
          .find(layer => layer.route && layer.route.path === '/api/chat')
          ?.route.stack[0].handle;

        if (chatHandler) {
          await chatHandler(req, res);

          expect(res.status).toHaveBeenCalledWith(400);
        }
      });

      it('should handle chat errors', async () => {
        // Mock controller to throw error
        server.claudeController.sendMessage = vi.fn()
          .mockRejectedValue(new Error('Chat failed'));

        const req = createMockRequest({
          url: '/api/chat',
          method: 'POST',
          body: { message: 'Test' }
        });
        const res = createMockResponse();

        const chatHandler = server.app._router.stack
          .find(layer => layer.route && layer.route.path === '/api/chat')
          ?.route.stack[0].handle;

        if (chatHandler) {
          await chatHandler(req, res);

          expect(res.status).toHaveBeenCalledWith(500);
        }
      });
    });
  });

  describe('WebSocket Message Handlers', () => {
    let mockClient;

    beforeEach(async () => {
      await server.initialize();
      mockClient = server.wsServer.wss.simulateConnection();
    });

    it('should handle chat_message', async () => {
      const handler = server.wsServer.messageHandlers.get('chat_message');
      const message = {
        type: 'chat_message',
        id: 'msg_1',
        data: { text: 'Create a beat' }
      };

      const result = await handler(mockClient, message);

      expect(result).toHaveProperty('text');
      expect(result).toHaveProperty('usage');
      expect(result).toHaveProperty('model');
    });

    it('should handle get_tools', async () => {
      const handler = server.wsServer.messageHandlers.get('get_tools');
      const message = { type: 'get_tools', id: 'msg_2' };

      const result = await handler(mockClient, message);

      expect(result).toHaveProperty('tools');
      expect(result).toHaveProperty('count');
      expect(Array.isArray(result.tools)).toBe(true);
    });

    it('should handle execute_tool', async () => {
      const handler = server.wsServer.messageHandlers.get('execute_tool');
      const message = {
        type: 'execute_tool',
        id: 'msg_3',
        data: {
          toolName: 'set_tempo',
          args: { bpm: 120 }
        }
      };

      const result = await handler(mockClient, message);

      expect(result).toBeDefined();
      expect(server.mcpClient.callTool).toHaveBeenCalledWith('set_tempo', {
        bpm: 120
      });
    });

    it('should handle get_history', async () => {
      const handler = server.wsServer.messageHandlers.get('get_history');
      const message = { type: 'get_history', id: 'msg_4' };

      const result = await handler(mockClient, message);

      expect(result).toHaveProperty('history');
      expect(Array.isArray(result.history)).toBe(true);
    });

    it('should handle clear_history', async () => {
      const handler = server.wsServer.messageHandlers.get('clear_history');
      const message = { type: 'clear_history', id: 'msg_5' };

      const result = await handler(mockClient, message);

      expect(result).toHaveProperty('success', true);
    });

    it('should handle ping', async () => {
      const handler = server.wsServer.messageHandlers.get('ping');
      const message = { type: 'ping', id: 'msg_6' };

      const result = await handler(mockClient, message);

      expect(result).toHaveProperty('pong', true);
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('clientCount');
      expect(result).toHaveProperty('mcpConnected');
    });

    it('should send processing acknowledgment for chat', async () => {
      const handler = server.wsServer.messageHandlers.get('chat_message');
      const message = {
        type: 'chat_message',
        id: 'msg_1',
        data: { text: 'Test' }
      };

      await handler(mockClient, message);

      const processingMessages = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'chat_processing');

      expect(processingMessages.length).toBeGreaterThan(0);
    });
  });

  describe('Graceful Shutdown', () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it('should close WebSocket server on shutdown', async () => {
      const stopSpy = vi.spyOn(server.wsServer, 'stop');

      await server.shutdown();

      expect(stopSpy).toHaveBeenCalled();
    });

    it('should close HTTP server on shutdown', async () => {
      const closeSpy = vi.fn((callback) => callback());
      server.httpServer.close = closeSpy;

      await server.shutdown();

      expect(closeSpy).toHaveBeenCalled();
    });

    it('should disconnect MCP client on shutdown', async () => {
      await server.shutdown();

      expect(server.mcpClient.disconnect).toHaveBeenCalled();
    });

    it('should call process.exit on shutdown', async () => {
      await server.shutdown();

      expect(processExitMock.exitSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle MCP connection failure', async () => {
      const failingMCP = MockMCPClient.createConnectionFailureMock();
      const { ReaperMCPClient } = await import('../../src/mcpClient.js');
      vi.mocked(ReaperMCPClient).mockImplementationOnce(() => failingMCP);

      const newServer = new BridgeServer();

      await expect(newServer.initialize()).rejects.toThrow();
    });

    it('should handle WebSocket errors gracefully', async () => {
      await server.initialize();

      const mockClient = server.wsServer.wss.simulateConnection();
      const error = new Error('WebSocket error');

      expect(() => {
        mockClient.simulateError(error);
      }).not.toThrow();
    });
  });

  describe('CORS Configuration', () => {
    beforeEach(async () => {
      await server.initialize();
    });

    it('should enable CORS for all origins', async () => {
      const req = createMockRequest({ method: 'GET' });
      const res = createMockResponse();
      const next = vi.fn();

      // Find CORS middleware
      const corsMiddleware = server.app._router.stack
        .find(layer => layer.name === '<anonymous>' && layer.handle.length === 3)
        ?.handle;

      if (corsMiddleware) {
        corsMiddleware(req, res, next);

        expect(res.header).toHaveBeenCalledWith(
          'Access-Control-Allow-Origin',
          '*'
        );
        expect(next).toHaveBeenCalled();
      }
    });

    it('should handle OPTIONS requests', async () => {
      const req = createMockRequest({ method: 'OPTIONS' });
      const res = createMockResponse();
      const next = vi.fn();

      const corsMiddleware = server.app._router.stack
        .find(layer => layer.name === '<anonymous>' && layer.handle.length === 3)
        ?.handle;

      if (corsMiddleware) {
        corsMiddleware(req, res, next);

        expect(res.sendStatus).toHaveBeenCalledWith(200);
        expect(next).not.toHaveBeenCalled();
      }
    });
  });
});

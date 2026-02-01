/**
 * Unit Tests for WebSocket Server
 * Tests connection handling, message routing, and error handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BridgeWebSocketServer } from '../../src/websocketServer.js';
import { MockWebSocket, MockWebSocketServer } from '../mocks/mockWebSocket.js';
import { chatMessage, getToolsMessage, invalidMessage } from '../fixtures/messages.js';
import { wait, waitForMockCall } from '../utils/testHelpers.js';

// Mock the ws module
vi.mock('ws', () => ({
  WebSocketServer: MockWebSocketServer
}));

describe('BridgeWebSocketServer', () => {
  let wsServer;
  const testPort = 3002;

  beforeEach(() => {
    wsServer = new BridgeWebSocketServer(testPort);
  });

  afterEach(() => {
    if (wsServer && wsServer.wss) {
      wsServer.stop();
    }
  });

  describe('Initialization', () => {
    it('should initialize with correct port', () => {
      expect(wsServer.port).toBe(testPort);
    });

    it('should initialize with empty clients set', () => {
      expect(wsServer.clients).toBeInstanceOf(Set);
      expect(wsServer.clients.size).toBe(0);
    });

    it('should initialize with empty message handlers map', () => {
      expect(wsServer.messageHandlers).toBeInstanceOf(Map);
      expect(wsServer.messageHandlers.size).toBe(0);
    });
  });

  describe('Server Start', () => {
    it('should create WebSocket server on start', () => {
      wsServer.start();
      expect(wsServer.wss).toBeDefined();
      expect(wsServer.wss).toBeInstanceOf(MockWebSocketServer);
    });

    it('should listen on correct port', () => {
      wsServer.start();
      expect(wsServer.wss.options.port).toBe(testPort);
    });
  });

  describe('Client Connection', () => {
    beforeEach(() => {
      wsServer.start();
    });

    it('should accept new client connections', () => {
      const mockClient = wsServer.wss.simulateConnection();
      expect(wsServer.clients.has(mockClient)).toBe(true);
    });

    it('should assign unique client ID', () => {
      const client1 = wsServer.wss.simulateConnection();
      const client2 = wsServer.wss.simulateConnection();

      expect(client1.clientId).toBeDefined();
      expect(client2.clientId).toBeDefined();
      expect(client1.clientId).not.toBe(client2.clientId);
    });

    it('should send welcome message on connection', () => {
      const mockClient = wsServer.wss.simulateConnection();

      expect(mockClient.send).toHaveBeenCalled();
      const welcomeMessage = JSON.parse(mockClient.send.mock.calls[0][0]);

      expect(welcomeMessage).toMatchObject({
        type: 'connection',
        status: 'connected',
        clientId: mockClient.clientId
      });
      expect(welcomeMessage.timestamp).toBeDefined();
    });

    it('should track multiple clients', () => {
      wsServer.wss.simulateConnection();
      wsServer.wss.simulateConnection();
      wsServer.wss.simulateConnection();

      expect(wsServer.clients.size).toBe(3);
      expect(wsServer.getClientCount()).toBe(3);
    });
  });

  describe('Message Handling', () => {
    let mockClient;

    beforeEach(() => {
      wsServer.start();
      mockClient = wsServer.wss.simulateConnection();
      mockClient.send.mockClear();
    });

    it('should handle valid JSON messages', async () => {
      const handler = vi.fn().mockResolvedValue({ success: true });
      wsServer.on('chat_message', handler);

      const message = chatMessage('Test message');
      mockClient.simulateMessage(message);

      await wait(50);

      expect(handler).toHaveBeenCalledWith(mockClient, message);
    });

    it('should call registered handler for message type', async () => {
      const handler = vi.fn().mockResolvedValue({ result: 'test' });
      wsServer.on('get_tools', handler);

      const message = getToolsMessage();
      mockClient.simulateMessage(message);

      await waitForMockCall(handler);

      expect(handler).toHaveBeenCalledWith(mockClient, message);
    });

    it('should send success response after handler execution', async () => {
      const handlerResult = { tools: [], count: 0 };
      const handler = vi.fn().mockResolvedValue(handlerResult);
      wsServer.on('get_tools', handler);

      const message = getToolsMessage('test_id_123');
      mockClient.simulateMessage(message);

      await waitForMockCall(handler);
      await wait(50);

      const responses = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'get_tools_response');

      expect(responses.length).toBeGreaterThan(0);
      const response = responses[0];

      expect(response).toMatchObject({
        type: 'get_tools_response',
        id: 'test_id_123',
        success: true,
        data: handlerResult
      });
    });

    it('should send error response on handler failure', async () => {
      const errorMessage = 'Handler failed';
      const handler = vi.fn().mockRejectedValue(new Error(errorMessage));
      wsServer.on('chat_message', handler);

      const message = chatMessage('Test');
      mockClient.simulateMessage(message);

      await waitForMockCall(handler);
      await wait(50);

      const responses = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'chat_message_response');

      expect(responses.length).toBeGreaterThan(0);
      const response = responses[0];

      expect(response.success).toBe(false);
      expect(response.error).toBe(errorMessage);
    });

    it('should handle unknown message types', async () => {
      const message = invalidMessage();
      mockClient.simulateMessage(message);

      await wait(50);

      const errorMessages = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'error');

      expect(errorMessages.length).toBeGreaterThan(0);
    });

    it('should handle malformed JSON', async () => {
      mockClient.simulateMessage('not-valid-json{');

      await wait(50);

      const errorMessages = mockClient.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'error');

      expect(errorMessages.length).toBeGreaterThan(0);
    });
  });

  describe('Client Communication', () => {
    let mockClient;

    beforeEach(() => {
      wsServer.start();
      mockClient = wsServer.wss.simulateConnection();
      mockClient.send.mockClear();
    });

    it('should send message to specific client', () => {
      const message = { type: 'test', data: 'hello' };
      wsServer.sendToClient(mockClient, message);

      expect(mockClient.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should not send to closed clients', () => {
      mockClient.readyState = MockWebSocket.CLOSED;

      wsServer.sendToClient(mockClient, { type: 'test' });

      expect(mockClient.send).not.toHaveBeenCalled();
    });

    it('should broadcast to all connected clients', () => {
      const client2 = wsServer.wss.simulateConnection();
      const client3 = wsServer.wss.simulateConnection();

      mockClient.send.mockClear();
      client2.send.mockClear();
      client3.send.mockClear();

      const message = { type: 'broadcast', data: 'hello all' };
      wsServer.broadcast(message);

      expect(mockClient.send).toHaveBeenCalledWith(JSON.stringify(message));
      expect(client2.send).toHaveBeenCalledWith(JSON.stringify(message));
      expect(client3.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should send error messages', () => {
      wsServer.sendError(mockClient, 'Test error', 'Error details');

      expect(mockClient.send).toHaveBeenCalled();
      const errorMsg = JSON.parse(mockClient.send.mock.calls[0][0]);

      expect(errorMsg).toMatchObject({
        type: 'error',
        error: 'Test error',
        details: 'Error details'
      });
    });
  });

  describe('Client Disconnection', () => {
    let mockClient;

    beforeEach(() => {
      wsServer.start();
      mockClient = wsServer.wss.simulateConnection();
    });

    it('should remove client on disconnect', () => {
      expect(wsServer.clients.has(mockClient)).toBe(true);

      mockClient.simulateClose();

      expect(wsServer.clients.has(mockClient)).toBe(false);
    });

    it('should update client count on disconnect', () => {
      const client2 = wsServer.wss.simulateConnection();

      expect(wsServer.getClientCount()).toBe(2);

      mockClient.simulateClose();

      expect(wsServer.getClientCount()).toBe(1);
    });
  });

  describe('Server Shutdown', () => {
    beforeEach(() => {
      wsServer.start();
    });

    it('should close all client connections on stop', () => {
      const client1 = wsServer.wss.simulateConnection();
      const client2 = wsServer.wss.simulateConnection();

      wsServer.stop();

      expect(client1.close).toHaveBeenCalledWith(1000, 'Server shutting down');
      expect(client2.close).toHaveBeenCalledWith(1000, 'Server shutting down');
    });

    it('should close WebSocket server', () => {
      wsServer.stop();

      expect(wsServer.wss.close).toHaveBeenCalled();
    });
  });

  describe('Utility Methods', () => {
    it('should generate unique client IDs', () => {
      const id1 = wsServer.generateClientId();
      const id2 = wsServer.generateClientId();

      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^client_/);
    });

    it('should return correct client count', () => {
      wsServer.start();

      expect(wsServer.getClientCount()).toBe(0);

      wsServer.wss.simulateConnection();
      expect(wsServer.getClientCount()).toBe(1);

      wsServer.wss.simulateConnection();
      expect(wsServer.getClientCount()).toBe(2);
    });
  });

  describe('Error Handling', () => {
    let mockClient;

    beforeEach(() => {
      wsServer.start();
      mockClient = wsServer.wss.simulateConnection();
    });

    it('should handle client errors gracefully', () => {
      const error = new Error('WebSocket error');

      expect(() => {
        mockClient.simulateError(error);
      }).not.toThrow();
    });

    it('should continue operating after client error', () => {
      mockClient.simulateError(new Error('Test error'));

      // Should still accept new connections
      const newClient = wsServer.wss.simulateConnection();
      expect(wsServer.clients.has(newClient)).toBe(true);
    });
  });
});

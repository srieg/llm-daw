/**
 * Mock WebSocket Implementation
 * Simulates WebSocket clients for testing
 */

import { vi } from 'vitest';
import { EventEmitter } from 'events';

export class MockWebSocket extends EventEmitter {
  constructor() {
    super();
    this.readyState = MockWebSocket.OPEN;
    this.send = vi.fn();
    this.close = vi.fn();
    this.clientId = null;
    this.OPEN = MockWebSocket.OPEN;
  }

  // WebSocket ready states
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  // Simulate receiving a message
  simulateMessage(data) {
    const messageEvent = typeof data === 'string' ? data : JSON.stringify(data);
    this.emit('message', Buffer.from(messageEvent));
  }

  // Simulate connection close
  simulateClose() {
    this.readyState = MockWebSocket.CLOSED;
    this.emit('close');
  }

  // Simulate error
  simulateError(error) {
    this.emit('error', error);
  }
}

export class MockWebSocketServer extends EventEmitter {
  constructor(options) {
    super();
    this.options = options;
    this.clients = new Set();
    this.close = vi.fn();
  }

  // Simulate a new client connection
  simulateConnection(mockClient = new MockWebSocket()) {
    const req = {
      socket: {
        remoteAddress: '127.0.0.1'
      }
    };

    this.clients.add(mockClient);
    this.emit('connection', mockClient, req);

    return mockClient;
  }

  // Simulate server close
  simulateClose() {
    this.close.mockImplementation((callback) => {
      this.clients.clear();
      if (callback) callback();
    });
  }
}

// Factory function for vi.mock
export function WebSocketServer(options) {
  return new MockWebSocketServer(options);
}

export default {
  WebSocket: MockWebSocket,
  WebSocketServer: MockWebSocketServer
};

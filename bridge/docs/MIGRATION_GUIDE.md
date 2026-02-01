# WebSocket Protocol Migration Guide

**Version:** 1.0.0 → Production Protocol
**Date:** 2025-11-22

This guide provides step-by-step instructions for migrating from the current WebSocket implementation to the production-ready protocol specification.

## Table of Contents

1. [Overview](#overview)
2. [Breaking Changes](#breaking-changes)
3. [Server-Side Migration](#server-side-migration)
4. [Client-Side Migration](#client-side-migration)
5. [Testing Strategy](#testing-strategy)
6. [Rollback Plan](#rollback-plan)
7. [Timeline](#timeline)

---

## Overview

### Current State

The current implementation (`bridge/src/websocketServer.js`) provides:
- Basic WebSocket server with connection handling
- Message type routing with handler registration
- Simple request-response pattern
- Error handling with basic error messages
- Client tracking and broadcast capabilities

### Target State

The production protocol adds:
- **Formal message schemas** with TypeScript types
- **Protocol versioning** and capability negotiation
- **Comprehensive error codes** with retry guidance
- **State synchronization** events
- **Batch request** support
- **Heartbeat/ping** mechanism
- **Authentication** infrastructure (optional)

### Migration Approach

**Incremental migration** - Add new features while maintaining backward compatibility where possible. This allows testing and validation at each step.

---

## Breaking Changes

### 1. Response Format Changes

**Current:**
```javascript
{
  type: 'chat_message_response',
  id: 'msg_123',
  success: true,
  data: { text: '...' }
}
```

**New:**
```javascript
{
  type: 'chat_message_response',
  id: 'msg_123',
  success: true,
  data: {
    text: '...',
    usage: { input_tokens: 100, output_tokens: 50 },
    model: 'claude-sonnet-4-5-20250929',
    toolsExecuted: 2
  },
  error: null,
  timestamp: 1732281234567
}
```

**Impact:** Clients expecting old format will still work (text field present), but won't have access to new metadata.

### 2. Connection Acknowledgment

**Current:**
```javascript
{
  type: 'connection',
  status: 'connected',
  clientId: 'client_123',
  timestamp: 1732281234567
}
```

**New:**
```javascript
{
  type: 'connection_ack',
  version: '1.0.0',
  clientId: 'client_123',
  timestamp: 1732281234567,
  capabilities: {
    maxMessageSize: 1048576,
    compressionSupported: false,
    batchRequestsSupported: true
  }
}
```

**Impact:** Breaking change - type changed from `connection` to `connection_ack`. Clients must update.

### 3. Error Format

**Current:**
```javascript
{
  type: 'error',
  error: 'Something went wrong',
  details: null,
  timestamp: 1732281234567
}
```

**New:**
```javascript
{
  type: 'error',
  error: {
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong',
    details: { ... },
    retryable: true,
    retryAfter: 5000
  },
  timestamp: 1732281234567
}
```

**Impact:** Breaking change - error is now an object instead of a string.

---

## Server-Side Migration

### Phase 1: Add Protocol Infrastructure

#### Step 1.1: Add Protocol Constants

Create `bridge/src/protocol/constants.js`:

```javascript
export const PROTOCOL_VERSION = '1.0.0';

export const ErrorCode = {
  INVALID_MESSAGE: 'INVALID_MESSAGE',
  UNKNOWN_MESSAGE_TYPE: 'UNKNOWN_MESSAGE_TYPE',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  MCP_DISCONNECTED: 'MCP_DISCONNECTED',
  MCP_TOOL_NOT_FOUND: 'MCP_TOOL_NOT_FOUND',
  MCP_TOOL_EXECUTION_FAILED: 'MCP_TOOL_EXECUTION_FAILED',
  CLAUDE_API_ERROR: 'CLAUDE_API_ERROR',
  CLAUDE_RATE_LIMIT: 'CLAUDE_RATE_LIMIT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  TIMEOUT: 'TIMEOUT',
  NOT_AUTHENTICATED: 'NOT_AUTHENTICATED',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  PROTOCOL_VERSION_MISMATCH: 'PROTOCOL_VERSION_MISMATCH',
};

export const DisconnectReason = {
  CLIENT_REQUESTED: 'client_requested',
  SERVER_SHUTDOWN: 'server_shutdown',
  IDLE_TIMEOUT: 'idle_timeout',
  PROTOCOL_ERROR: 'protocol_error',
};

export const HEARTBEAT_INTERVAL = 30000;
export const REQUEST_TIMEOUT = 30000;
export const MAX_MESSAGE_SIZE = 1048576;
```

#### Step 1.2: Create Error Builder

Create `bridge/src/protocol/errors.js`:

```javascript
import { ErrorCode } from './constants.js';

export class ProtocolError extends Error {
  constructor(code, message, details = {}, retryable = false, retryAfter = null) {
    super(message);
    this.code = code;
    this.details = details;
    this.retryable = retryable;
    this.retryAfter = retryAfter;
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      retryable: this.retryable,
      retryAfter: this.retryAfter,
    };
  }
}

// Factory functions for common errors
export const errors = {
  invalidMessage: (details) =>
    new ProtocolError(ErrorCode.INVALID_MESSAGE, 'Invalid message format', details, false),

  unknownMessageType: (type) =>
    new ProtocolError(
      ErrorCode.UNKNOWN_MESSAGE_TYPE,
      `Unknown message type: ${type}`,
      { type },
      false
    ),

  invalidPayload: (field, expected, received) =>
    new ProtocolError(
      ErrorCode.INVALID_PAYLOAD,
      `Invalid payload: missing or invalid field '${field}'`,
      { field, expected, received },
      false
    ),

  mcpDisconnected: () =>
    new ProtocolError(
      ErrorCode.MCP_DISCONNECTED,
      'MCP server is not connected',
      {},
      true
    ),

  mcpToolNotFound: (toolName) =>
    new ProtocolError(
      ErrorCode.MCP_TOOL_NOT_FOUND,
      `MCP tool not found: ${toolName}`,
      { toolName },
      false
    ),

  mcpToolExecutionFailed: (toolName, error) =>
    new ProtocolError(
      ErrorCode.MCP_TOOL_EXECUTION_FAILED,
      `MCP tool execution failed: ${toolName}`,
      { toolName, originalError: error.message },
      true
    ),

  claudeApiError: (error) =>
    new ProtocolError(
      ErrorCode.CLAUDE_API_ERROR,
      'Claude API error',
      { originalError: error.message },
      true
    ),

  claudeRateLimit: (resetAt) =>
    new ProtocolError(
      ErrorCode.CLAUDE_RATE_LIMIT,
      'Rate limit exceeded',
      { resetAt },
      true,
      Math.max(0, resetAt - Date.now())
    ),

  internalError: (error) =>
    new ProtocolError(
      ErrorCode.INTERNAL_ERROR,
      'Internal server error',
      { originalError: error.message },
      true
    ),

  timeout: (operation) =>
    new ProtocolError(
      ErrorCode.TIMEOUT,
      `Operation timed out: ${operation}`,
      { operation },
      true
    ),
};
```

#### Step 1.3: Update WebSocket Server

Update `bridge/src/websocketServer.js`:

```javascript
import { WebSocketServer } from 'ws';
import { PROTOCOL_VERSION, HEARTBEAT_INTERVAL, MAX_MESSAGE_SIZE } from './protocol/constants.js';
import { ProtocolError, errors } from './protocol/errors.js';

export class BridgeWebSocketServer {
  constructor(port) {
    this.port = port;
    this.wss = null;
    this.clients = new Set();
    this.messageHandlers = new Map();
    this.version = PROTOCOL_VERSION;
  }

  start() {
    this.wss = new WebSocketServer({
      port: this.port,
      maxPayload: MAX_MESSAGE_SIZE
    });

    this.wss.on('connection', (ws, req) => {
      const clientId = this.generateClientId();
      console.log(`WebSocket client connected: ${clientId}`);

      this.clients.add(ws);
      ws.clientId = clientId;
      ws.isAlive = true;

      // Send connection acknowledgment with protocol version
      this.sendToClient(ws, {
        type: 'connection_ack',
        version: this.version,
        clientId: clientId,
        timestamp: Date.now(),
        capabilities: {
          maxMessageSize: MAX_MESSAGE_SIZE,
          compressionSupported: false,
          batchRequestsSupported: true,
        },
      });

      // Setup ping/pong heartbeat
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', async (data) => {
        try {
          // Validate message size
          if (data.length > MAX_MESSAGE_SIZE) {
            throw errors.invalidMessage({ reason: 'Message too large' });
          }

          const message = JSON.parse(data.toString());

          // Validate message structure
          if (!message.type) {
            throw errors.invalidPayload('type', 'string', 'undefined');
          }

          console.log(`Received message from ${clientId}:`, message.type);
          await this.handleMessage(ws, message);
        } catch (error) {
          console.error(`Error handling message from ${clientId}:`, error);

          if (error instanceof ProtocolError) {
            this.sendErrorResponse(ws, message?.id, error);
          } else {
            this.sendErrorResponse(ws, message?.id, errors.internalError(error));
          }
        }
      });

      ws.on('close', () => {
        console.log(`WebSocket client disconnected: ${clientId}`);
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for ${clientId}:`, error);
      });
    });

    // Setup heartbeat interval
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (!ws.isAlive) {
          console.log(`Client ${ws.clientId} timed out`);
          return ws.terminate();
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, HEARTBEAT_INTERVAL);

    console.log(`WebSocket server listening on port ${this.port}`);
    console.log(`Protocol version: ${this.version}`);
  }

  async handleMessage(ws, message) {
    const { type, id } = message;

    const handler = this.messageHandlers.get(type);

    if (!handler) {
      throw errors.unknownMessageType(type);
    }

    try {
      const result = await handler(ws, message);

      // Send success response with enhanced format
      this.sendToClient(ws, {
        type: `${type}_response`,
        id: id,
        success: true,
        data: result,
        error: null,
        timestamp: Date.now(),
      });
    } catch (error) {
      throw error; // Re-throw to be caught by outer try-catch
    }
  }

  sendErrorResponse(ws, requestId, error) {
    this.sendToClient(ws, {
      type: 'error',
      id: requestId,
      success: false,
      data: null,
      error: error.toJSON(),
      timestamp: Date.now(),
    });
  }

  // ... rest of the methods remain the same ...

  stop() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.clients.forEach((client) => {
        this.sendToClient(client, {
          type: 'disconnect',
          reason: 'server_shutdown',
          message: 'Server shutting down',
          timestamp: Date.now(),
        });
        client.close(1000, 'Server shutting down');
      });

      this.wss.close(() => {
        console.log('WebSocket server closed');
      });
    }
  }
}
```

### Phase 2: Update Message Handlers

Update handlers in `bridge/src/server.js` to return enhanced data:

```javascript
setupWebSocketHandlers() {
  // Chat message handler - return enhanced response
  this.wsServer.on('chat_message', async (ws, message) => {
    const { text } = message.data;

    if (!text || typeof text !== 'string') {
      throw errors.invalidPayload('data.text', 'string', typeof text);
    }

    console.log(`Processing chat message: "${text.substring(0, 50)}..."`);

    // Send processing event
    this.wsServer.sendToClient(ws, {
      type: 'chat_processing',
      messageId: message.id,
      status: 'thinking',
      progress: {
        currentStep: 1,
        totalSteps: 3,
        description: 'Analyzing your request...',
      },
      timestamp: Date.now(),
    });

    const response = await this.claudeController.sendMessage(text);

    // Return enhanced data format
    return {
      text: response.text,
      usage: response.usage,
      model: response.model,
      toolsExecuted: response.toolsExecuted || 0,
    };
  });

  // Get tools handler
  this.wsServer.on('get_tools', async (ws, message) => {
    if (!this.mcpClient.isConnected()) {
      throw errors.mcpDisconnected();
    }

    return {
      tools: this.mcpClient.getTools(),
      count: this.mcpClient.getTools().length,
      profile: process.env.MCP_TOOL_PROFILE || 'dsl-production',
    };
  });

  // Execute tool handler
  this.wsServer.on('execute_tool', async (ws, message) => {
    const { toolName, args } = message.data;

    if (!toolName || typeof toolName !== 'string') {
      throw errors.invalidPayload('data.toolName', 'string', typeof toolName);
    }

    if (!this.mcpClient.isConnected()) {
      throw errors.mcpDisconnected();
    }

    console.log(`Direct tool execution: ${toolName}`);

    try {
      const result = await this.mcpClient.callTool(toolName, args);
      return result;
    } catch (error) {
      throw errors.mcpToolExecutionFailed(toolName, error);
    }
  });

  // Get history handler
  this.wsServer.on('get_history', async (ws, message) => {
    const { limit, beforeId } = message.data || {};
    const history = this.claudeController.getHistory();

    // Apply pagination if requested
    let paginatedHistory = history;
    if (beforeId) {
      const index = history.findIndex((msg) => msg.id === beforeId);
      if (index > 0) {
        paginatedHistory = history.slice(0, index);
      }
    }

    if (limit && typeof limit === 'number') {
      paginatedHistory = paginatedHistory.slice(-limit);
    }

    return {
      history: paginatedHistory,
      hasMore: paginatedHistory.length < history.length,
      nextCursor: paginatedHistory.length > 0 ? paginatedHistory[0].id : null,
    };
  });

  // Clear history handler
  this.wsServer.on('clear_history', async (ws, message) => {
    const previousCount = this.claudeController.getHistory().length;
    this.claudeController.clearHistory();

    return {
      messagesCleared: previousCount
    };
  });

  // Ping handler
  this.wsServer.on('ping', async (ws, message) => {
    return {
      pong: true,
      serverTime: Date.now(),
      clientCount: this.wsServer.getClientCount(),
      mcpConnected: this.mcpClient.isConnected(),
      toolsAvailable: this.mcpClient.getTools().length,
    };
  });

  // NEW: Server status handler
  this.wsServer.on('get_server_status', async (ws, message) => {
    return {
      version: '1.0.0',
      protocolVersion: PROTOCOL_VERSION,
      uptime: process.uptime() * 1000,
      mcp: {
        connected: this.mcpClient.isConnected(),
        toolsLoaded: this.mcpClient.getTools().length,
        profile: process.env.MCP_TOOL_PROFILE || 'dsl-production',
      },
      claude: {
        model: 'claude-sonnet-4-5-20250929',
        available: true,
      },
      clients: {
        connected: this.wsServer.getClientCount(),
        total: this.wsServer.getClientCount(), // TODO: Track historical
      },
    };
  });

  // NEW: Batch request handler
  this.wsServer.on('batch_request', async (ws, message) => {
    const { requests, stopOnError = false } = message.data;

    if (!Array.isArray(requests)) {
      throw errors.invalidPayload('data.requests', 'array', typeof requests);
    }

    const responses = [];
    let completed = 0;
    let failed = 0;

    for (const request of requests) {
      try {
        const handler = this.wsServer.messageHandlers.get(request.type);
        if (!handler) {
          throw errors.unknownMessageType(request.type);
        }

        const result = await handler(ws, request);
        responses.push({
          type: `${request.type}_response`,
          id: request.id,
          success: true,
          data: result,
          error: null,
        });
        completed++;
      } catch (error) {
        const protocolError = error instanceof ProtocolError ? error : errors.internalError(error);
        responses.push({
          type: `${request.type}_response`,
          id: request.id,
          success: false,
          data: null,
          error: protocolError.toJSON(),
        });
        failed++;

        if (stopOnError) {
          break;
        }
      }
    }

    return {
      responses,
      completed,
      failed,
    };
  });
}
```

### Phase 3: Add State Broadcasting

Add state update broadcasting to `bridge/src/server.js`:

```javascript
class BridgeServer {
  // ... existing code ...

  broadcastStateUpdate(updateType, data) {
    this.wsServer.broadcast({
      type: 'state_update',
      updateType,
      data,
      timestamp: Date.now(),
    });
  }

  async initialize() {
    // ... existing initialization ...

    // Broadcast when MCP connection changes
    this.mcpClient.on('connected', () => {
      this.broadcastStateUpdate('connection', {
        mcpConnected: true,
        toolCount: this.mcpClient.getTools().length,
      });
    });

    this.mcpClient.on('disconnected', () => {
      this.broadcastStateUpdate('connection', {
        mcpConnected: false,
        toolCount: 0,
      });
    });
  }
}
```

---

## Client-Side Migration

### Phase 1: Update Client Types

If using TypeScript, copy `bridge/types/websocket-protocol.d.ts` to your client project.

### Phase 2: Update WebSocket Client

Create or update `src/lib/websocket-client.ts`:

```typescript
import type {
  WebSocketMessage,
  ClientRequest,
  ServerResponse,
  ServerEvent,
  ConnectionAckMessage,
  ErrorCode,
} from './types/websocket-protocol';

export class LLMDAWWebSocketClient {
  private ws: WebSocket | null = null;
  private pendingRequests = new Map<string, PendingRequest>();
  private eventHandlers = new Map<string, EventHandler[]>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private protocolVersion: string | null = null;

  constructor(private url: string) {}

  connect(): Promise<ConnectionAckMessage> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        const message: WebSocketMessage = JSON.parse(event.data);

        // Handle connection acknowledgment
        if (message.type === 'connection_ack') {
          this.protocolVersion = message.version;
          console.log(`Protocol version: ${this.protocolVersion}`);
          resolve(message);
          return;
        }

        this.handleMessage(message);
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      };

      this.ws.onclose = () => {
        console.log('WebSocket disconnected');
        this.handleReconnect();
      };
    });
  }

  async request<T extends ClientRequest>(
    type: T['type'],
    data?: any
  ): Promise<any> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket not connected');
    }

    const id = this.generateId();
    const message: ClientRequest = {
      type,
      id,
      data,
      timestamp: Date.now(),
    };

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.ws!.send(JSON.stringify(message));

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error('Request timeout'));
        }
      }, 30000);
    });
  }

  on(eventType: string, handler: EventHandler) {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(handler);
  }

  off(eventType: string, handler: EventHandler) {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnecting');
      this.ws = null;
    }
  }

  private handleMessage(message: WebSocketMessage) {
    // Handle response to pending request
    if ('id' in message && 'success' in message) {
      const response = message as ServerResponse;
      const pending = this.pendingRequests.get(response.id);

      if (pending) {
        this.pendingRequests.delete(response.id);

        if (response.success) {
          pending.resolve(response.data);
        } else {
          const error = new Error(response.error!.message);
          (error as any).code = response.error!.code;
          (error as any).details = response.error!.details;
          (error as any).retryable = response.error!.retryable;
          pending.reject(error);
        }
      }
      return;
    }

    // Handle server event
    const event = message as ServerEvent;
    const handlers = this.eventHandlers.get(event.type) || [];
    handlers.forEach((handler) => handler(event));
  }

  private handleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts);
    console.log(`Reconnecting in ${delay}ms...`);

    setTimeout(() => {
      this.reconnectAttempts++;
      this.connect().catch((error) => {
        console.error('Reconnection failed:', error);
      });
    }, delay);
  }

  private generateId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
}

type EventHandler = (event: ServerEvent) => void;
```

### Phase 3: Update UI Components

Update chat interface to use new client:

```typescript
import { LLMDAWWebSocketClient } from './lib/websocket-client';

// Initialize client
const wsClient = new LLMDAWWebSocketClient('ws://localhost:3002');

// Connect and handle connection ack
await wsClient.connect();

// Listen for events
wsClient.on('chat_processing', (event) => {
  console.log('Chat processing:', event.status);
  // Update UI to show processing state
});

wsClient.on('state_update', (event) => {
  console.log('State update:', event.updateType, event.data);
  // Update UI with new state
});

// Send chat message
try {
  const response = await wsClient.request('chat_message', {
    text: 'Create a lofi beat at 85 BPM',
  });
  console.log('Response:', response.text);
} catch (error) {
  console.error('Error:', error.message);
  if (error.retryable) {
    console.log('This error is retryable');
  }
}
```

---

## Testing Strategy

### Unit Tests

Create `bridge/test/protocol.test.js`:

```javascript
import { describe, it, expect } from 'vitest';
import { ProtocolError, errors } from '../src/protocol/errors.js';
import { ErrorCode } from '../src/protocol/constants.js';

describe('Protocol Errors', () => {
  it('should create error with correct structure', () => {
    const error = errors.invalidMessage({ reason: 'test' });

    expect(error).toBeInstanceOf(ProtocolError);
    expect(error.code).toBe(ErrorCode.INVALID_MESSAGE);
    expect(error.retryable).toBe(false);

    const json = error.toJSON();
    expect(json).toHaveProperty('code');
    expect(json).toHaveProperty('message');
    expect(json).toHaveProperty('details');
    expect(json).toHaveProperty('retryable');
  });

  it('should calculate retry delay for rate limit errors', () => {
    const resetAt = Date.now() + 60000;
    const error = errors.claudeRateLimit(resetAt);

    expect(error.retryable).toBe(true);
    expect(error.retryAfter).toBeGreaterThan(0);
    expect(error.retryAfter).toBeLessThanOrEqual(60000);
  });
});
```

### Integration Tests

Create `bridge/test/websocket.integration.test.js`:

```javascript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import WebSocket from 'ws';
import { BridgeServer } from '../src/server.js';

describe('WebSocket Protocol Integration', () => {
  let server;
  let client;

  beforeAll(async () => {
    // Start test server
    server = new BridgeServer();
    await server.initialize();
  });

  afterAll(async () => {
    await server.shutdown();
  });

  it('should send connection_ack on connect', (done) => {
    client = new WebSocket('ws://localhost:3002');

    client.on('message', (data) => {
      const message = JSON.parse(data);

      expect(message.type).toBe('connection_ack');
      expect(message.version).toBe('1.0.0');
      expect(message.clientId).toBeDefined();
      expect(message.capabilities).toBeDefined();

      done();
    });
  });

  it('should handle ping request', async () => {
    const response = await sendRequest(client, {
      type: 'ping',
      id: 'test_ping_1',
    });

    expect(response.type).toBe('ping_response');
    expect(response.success).toBe(true);
    expect(response.data.pong).toBe(true);
    expect(response.data.mcpConnected).toBeDefined();
  });

  it('should return error for invalid message type', async () => {
    const response = await sendRequest(client, {
      type: 'invalid_type',
      id: 'test_invalid_1',
    });

    expect(response.success).toBe(false);
    expect(response.error).toBeDefined();
    expect(response.error.code).toBe('UNKNOWN_MESSAGE_TYPE');
  });
});

function sendRequest(ws, message) {
  return new Promise((resolve) => {
    const handler = (data) => {
      const response = JSON.parse(data);
      if (response.id === message.id) {
        ws.off('message', handler);
        resolve(response);
      }
    };

    ws.on('message', handler);
    ws.send(JSON.stringify(message));
  });
}
```

### Manual Testing Checklist

- [ ] Connection establishment and acknowledgment
- [ ] Ping/pong heartbeat
- [ ] Chat message request/response
- [ ] Tool list retrieval
- [ ] Tool execution
- [ ] History retrieval with pagination
- [ ] History clearing
- [ ] Batch requests
- [ ] Error handling for each error code
- [ ] Reconnection after disconnection
- [ ] Multiple simultaneous clients
- [ ] Large message handling
- [ ] Graceful shutdown

---

## Rollback Plan

### Immediate Rollback

If critical issues are discovered:

1. **Revert server changes:**
   ```bash
   git revert <migration-commit-hash>
   git push
   ```

2. **Redeploy previous version:**
   ```bash
   npm run deploy:rollback
   ```

### Gradual Rollback

For non-critical issues:

1. **Add compatibility mode** - Support both old and new protocol formats
2. **Feature flag** - Disable new features via environment variable
3. **Staged rollback** - Roll back features incrementally

### Data Considerations

- **No data migration required** - Protocol changes are stateless
- **Client compatibility** - Old clients will continue to work with compatibility mode

---

## Timeline

### Week 1: Infrastructure

- [ ] Day 1-2: Implement protocol constants and error system
- [ ] Day 3-4: Update WebSocket server with new message format
- [ ] Day 5: Add unit tests and documentation

### Week 2: Handlers

- [ ] Day 1-2: Update all message handlers with enhanced responses
- [ ] Day 3: Add batch request support
- [ ] Day 4: Add state broadcasting
- [ ] Day 5: Integration testing

### Week 3: Client

- [ ] Day 1-2: Update client library
- [ ] Day 3-4: Update UI components
- [ ] Day 5: End-to-end testing

### Week 4: Deployment

- [ ] Day 1-2: Staging deployment and testing
- [ ] Day 3: Production deployment
- [ ] Day 4-5: Monitoring and bug fixes

---

## Post-Migration

### Monitoring

Monitor these metrics:

- **Connection success rate**
- **Message error rate by error code**
- **Average response time**
- **Client reconnection rate**
- **Protocol version distribution**

### Documentation Updates

- [ ] Update README with new protocol details
- [ ] Update API documentation
- [ ] Create protocol examples repository
- [ ] Record demo videos showing new features

### Future Enhancements

Consider for future versions:

- **Authentication** (v1.1.0)
- **Message compression** (v1.1.0)
- **Binary message support** (v1.2.0)
- **Multiplexed streams** (v2.0.0)

---

## Support

For questions or issues during migration:

- **Documentation**: See `bridge/docs/WEBSOCKET_PROTOCOL.md`
- **Type Definitions**: See `bridge/types/websocket-protocol.d.ts`
- **Issues**: Create GitHub issue with `protocol-migration` label

---

**End of Migration Guide**

# LLM DAW WebSocket Protocol Specification

**Version:** 1.0.0
**Status:** Production Ready
**Last Updated:** 2025-11-22

## Table of Contents

1. [Overview](#overview)
2. [Connection Lifecycle](#connection-lifecycle)
3. [Message Format](#message-format)
4. [Message Types](#message-types)
5. [Error Handling](#error-handling)
6. [State Synchronization](#state-synchronization)
7. [Security Considerations](#security-considerations)
8. [Versioning Strategy](#versioning-strategy)
9. [Examples](#examples)

---

## Overview

The LLM DAW WebSocket Protocol defines bidirectional real-time communication between the React web UI client and the Node.js bridge server, which orchestrates interactions between Claude AI and Reaper DAW via MCP (Model Context Protocol).

### Design Principles

- **Type Safety**: All messages are strongly typed with JSON schemas
- **Request-Response Pattern**: Client requests receive explicit responses with matching IDs
- **Server Push**: Server can push state updates and events to clients
- **Error Transparency**: Comprehensive error reporting with actionable details
- **Version Negotiation**: Protocol version compatibility checking on connection
- **Idempotency**: Operations can be safely retried without side effects

### Connection Details

- **Transport**: WebSocket (ws:// or wss://)
- **Default Port**: 3002 (configurable via WS_PORT env var)
- **Encoding**: JSON (UTF-8)
- **Heartbeat**: Ping/pong every 30 seconds
- **Reconnection**: Exponential backoff with jitter

---

## Connection Lifecycle

### 1. Connection Establishment

```
Client                          Server
  |                               |
  |-------- WebSocket Connect --->|
  |                               |
  |<------- connection_ack -------|
  |         (clientId, version)   |
  |                               |
```

**Server sends on connection:**

```json
{
  "type": "connection_ack",
  "version": "1.0.0",
  "clientId": "client_1732281234567_abc123xyz",
  "timestamp": 1732281234567,
  "capabilities": {
    "maxMessageSize": 1048576,
    "compressionSupported": false,
    "batchRequestsSupported": true
  }
}
```

### 2. Active Connection

During an active connection:
- Client can send requests (with unique `id`)
- Server responds to each request (matching `id`)
- Server can push unsolicited events (no `id`)
- Heartbeat ping/pong maintains connection

### 3. Disconnection

**Graceful shutdown:**
```json
{
  "type": "disconnect",
  "reason": "client_requested",
  "timestamp": 1732281234567
}
```

**Close codes:**
- `1000`: Normal closure
- `1001`: Client going away
- `1002`: Protocol error
- `1003`: Unsupported data
- `1011`: Server error

---

## Message Format

### Base Message Structure

All messages follow this base structure:

```typescript
{
  // Message type (required)
  "type": string,

  // Request ID for request-response correlation (required for requests)
  "id": string,

  // Protocol version (optional, defaults to server version)
  "version": string,

  // Message payload (optional, type-specific)
  "data": object,

  // Timestamp in milliseconds since Unix epoch (server-added)
  "timestamp": number
}
```

### Request Message

Client requests that expect a response:

```typescript
{
  "type": "chat_message" | "get_tools" | "execute_tool" | ...,
  "id": "req_1732281234567_xyz789",
  "version": "1.0.0",
  "data": {
    // Type-specific payload
  }
}
```

### Response Message

Server responses correlating to client requests:

```typescript
{
  "type": "chat_message_response" | "get_tools_response" | ...,
  "id": "req_1732281234567_xyz789",  // Matches request ID
  "success": boolean,
  "data": object | null,
  "error": {
    "code": string,
    "message": string,
    "details": object
  } | null,
  "timestamp": 1732281234567
}
```

### Event Message

Server-initiated events (no request correlation):

```typescript
{
  "type": "state_update" | "tool_execution_progress" | ...,
  "data": {
    // Event-specific payload
  },
  "timestamp": 1732281234567
}
```

---

## Message Types

### Connection Messages

#### `connection_ack` (Server → Client)

Sent immediately upon WebSocket connection.

**Payload:**
```typescript
{
  "type": "connection_ack",
  "version": "1.0.0",
  "clientId": string,
  "timestamp": number,
  "capabilities": {
    "maxMessageSize": number,
    "compressionSupported": boolean,
    "batchRequestsSupported": boolean
  }
}
```

#### `disconnect` (Bidirectional)

Graceful disconnection notification.

**Payload:**
```typescript
{
  "type": "disconnect",
  "reason": "client_requested" | "server_shutdown" | "idle_timeout" | "protocol_error",
  "message": string,
  "timestamp": number
}
```

#### `ping` (Client → Server)

Heartbeat to verify connection health.

**Request:**
```typescript
{
  "type": "ping",
  "id": "ping_1732281234567",
  "timestamp": 1732281234567
}
```

**Response:**
```typescript
{
  "type": "ping_response",
  "id": "ping_1732281234567",
  "success": true,
  "data": {
    "pong": true,
    "serverTime": 1732281234568,
    "clientCount": 1,
    "mcpConnected": true,
    "toolsAvailable": 53
  },
  "timestamp": 1732281234568
}
```

---

### AI Chat Messages

#### `chat_message` (Client → Server)

Send a user message to Claude AI for processing.

**Request:**
```typescript
{
  "type": "chat_message",
  "id": "msg_1732281234567_abc",
  "data": {
    "text": string,          // User message content
    "context": {            // Optional context
      "trackId": string,
      "clipId": string,
      "timestamp": number
    } | null
  }
}
```

**Response:**
```typescript
{
  "type": "chat_message_response",
  "id": "msg_1732281234567_abc",
  "success": true,
  "data": {
    "text": string,         // Claude's response
    "usage": {
      "input_tokens": number,
      "output_tokens": number
    },
    "model": string,        // e.g., "claude-sonnet-4-5-20250929"
    "toolsExecuted": number // Number of tool calls made
  },
  "timestamp": 1732281234890
}
```

#### `chat_processing` (Server → Client)

Event pushed while Claude is processing a message.

**Event:**
```typescript
{
  "type": "chat_processing",
  "messageId": "msg_1732281234567_abc",
  "status": "thinking" | "executing_tools" | "finalizing",
  "progress": {
    "currentStep": number,
    "totalSteps": number,
    "description": string
  },
  "timestamp": 1732281234650
}
```

---

### MCP Tool Messages

#### `get_tools` (Client → Server)

Request list of available MCP tools from Reaper.

**Request:**
```typescript
{
  "type": "get_tools",
  "id": "tools_1732281234567"
}
```

**Response:**
```typescript
{
  "type": "get_tools_response",
  "id": "tools_1732281234567",
  "success": true,
  "data": {
    "tools": [
      {
        "name": string,
        "description": string,
        "inputSchema": {
          "type": "object",
          "properties": object,
          "required": string[]
        }
      }
    ],
    "count": number,
    "profile": "dsl-production"
  },
  "timestamp": 1732281234580
}
```

#### `execute_tool` (Client → Server)

Directly execute an MCP tool (for testing/debugging).

**Request:**
```typescript
{
  "type": "execute_tool",
  "id": "exec_1732281234567",
  "data": {
    "toolName": string,
    "args": object
  }
}
```

**Response:**
```typescript
{
  "type": "execute_tool_response",
  "id": "exec_1732281234567",
  "success": true,
  "data": {
    "content": [
      {
        "type": "text",
        "text": string
      }
    ]
  },
  "timestamp": 1732281234780
}
```

#### `tool_execution_progress` (Server → Client)

Event pushed during long-running tool execution.

**Event:**
```typescript
{
  "type": "tool_execution_progress",
  "toolName": string,
  "executionId": string,
  "status": "started" | "running" | "completed" | "failed",
  "progress": number,      // 0-100
  "message": string,
  "timestamp": 1732281234700
}
```

---

### History Management Messages

#### `get_history` (Client → Server)

Request conversation history.

**Request:**
```typescript
{
  "type": "get_history",
  "id": "hist_1732281234567",
  "data": {
    "limit": number,        // Optional, max messages to return
    "beforeId": string      // Optional, pagination cursor
  }
}
```

**Response:**
```typescript
{
  "type": "get_history_response",
  "id": "hist_1732281234567",
  "success": true,
  "data": {
    "history": [
      {
        "role": "user" | "assistant",
        "content": string | object[],
        "timestamp": number
      }
    ],
    "hasMore": boolean,
    "nextCursor": string | null
  },
  "timestamp": 1732281234580
}
```

#### `clear_history` (Client → Server)

Clear conversation history.

**Request:**
```typescript
{
  "type": "clear_history",
  "id": "clear_1732281234567"
}
```

**Response:**
```typescript
{
  "type": "clear_history_response",
  "id": "clear_1732281234567",
  "success": true,
  "data": {
    "messagesCleared": number
  },
  "timestamp": 1732281234590
}
```

---

### State Synchronization Messages

#### `state_update` (Server → Client)

Pushed when server state changes.

**Event:**
```typescript
{
  "type": "state_update",
  "updateType": "connection" | "tools" | "processing",
  "data": {
    "mcpConnected": boolean,
    "toolCount": number,
    "processingMessage": boolean,
    "clientCount": number
  },
  "timestamp": 1732281234600
}
```

#### `get_server_status` (Client → Server)

Request current server status.

**Request:**
```typescript
{
  "type": "get_server_status",
  "id": "status_1732281234567"
}
```

**Response:**
```typescript
{
  "type": "get_server_status_response",
  "id": "status_1732281234567",
  "success": true,
  "data": {
    "version": "1.0.0",
    "protocolVersion": "1.0.0",
    "uptime": number,       // milliseconds
    "mcp": {
      "connected": boolean,
      "toolsLoaded": number,
      "profile": string
    },
    "claude": {
      "model": string,
      "available": boolean
    },
    "clients": {
      "connected": number,
      "total": number        // historical
    }
  },
  "timestamp": 1732281234600
}
```

---

### Batch Request Messages

#### `batch_request` (Client → Server)

Execute multiple requests in a single message.

**Request:**
```typescript
{
  "type": "batch_request",
  "id": "batch_1732281234567",
  "data": {
    "requests": [
      {
        "type": string,
        "id": string,
        "data": object
      }
    ],
    "stopOnError": boolean   // Default: false
  }
}
```

**Response:**
```typescript
{
  "type": "batch_request_response",
  "id": "batch_1732281234567",
  "success": true,
  "data": {
    "responses": [
      {
        "type": string,
        "id": string,
        "success": boolean,
        "data": object | null,
        "error": object | null
      }
    ],
    "completed": number,
    "failed": number
  },
  "timestamp": 1732281234890
}
```

---

## Error Handling

### Error Response Format

All errors follow this structure:

```typescript
{
  "type": "{request_type}_response",
  "id": string,
  "success": false,
  "error": {
    "code": string,           // Machine-readable error code
    "message": string,        // Human-readable message
    "details": {              // Optional contextual details
      "field": string,
      "expected": string,
      "received": string
    },
    "retryable": boolean,     // Can client retry?
    "retryAfter": number      // Milliseconds to wait before retry
  },
  "timestamp": number
}
```

### Standard Error Codes

| Code | Description | Retryable |
|------|-------------|-----------|
| `INVALID_MESSAGE` | Malformed JSON or missing required fields | No |
| `UNKNOWN_MESSAGE_TYPE` | Message type not recognized | No |
| `INVALID_PAYLOAD` | Data payload validation failed | No |
| `MCP_DISCONNECTED` | MCP server not connected | Yes |
| `MCP_TOOL_NOT_FOUND` | Requested tool doesn't exist | No |
| `MCP_TOOL_EXECUTION_FAILED` | Tool execution error | Yes |
| `CLAUDE_API_ERROR` | Anthropic API error | Yes |
| `CLAUDE_RATE_LIMIT` | Rate limit exceeded | Yes |
| `INTERNAL_ERROR` | Unexpected server error | Yes |
| `TIMEOUT` | Operation timed out | Yes |
| `NOT_AUTHENTICATED` | Authentication required | No |
| `INSUFFICIENT_PERMISSIONS` | Missing required permissions | No |
| `PROTOCOL_VERSION_MISMATCH` | Incompatible protocol versions | No |

### Error Example

```json
{
  "type": "chat_message_response",
  "id": "msg_1732281234567_abc",
  "success": false,
  "error": {
    "code": "CLAUDE_RATE_LIMIT",
    "message": "Rate limit exceeded. Please try again in 60 seconds.",
    "details": {
      "limit": 50,
      "remaining": 0,
      "resetAt": 1732281294567
    },
    "retryable": true,
    "retryAfter": 60000
  },
  "timestamp": 1732281234567
}
```

---

## State Synchronization

### Optimistic Updates

Clients should implement optimistic updates for better UX:

1. **Client** sends request and immediately updates local UI
2. **Server** processes request and sends response
3. **Client** reconciles local state with server response

### State Recovery

On reconnection after disconnection:

```typescript
// Client requests current state
{
  "type": "get_server_status",
  "id": "recovery_1732281234567"
}

// Server responds with full state
{
  "type": "get_server_status_response",
  "id": "recovery_1732281234567",
  "success": true,
  "data": {
    "version": "1.0.0",
    "mcp": { ... },
    "claude": { ... }
  }
}
```

### Event Subscription

Clients automatically receive state update events:

```typescript
{
  "type": "state_update",
  "updateType": "connection",
  "data": {
    "mcpConnected": false
  },
  "timestamp": 1732281234567
}
```

---

## Security Considerations

### Authentication

**Current:** No authentication (development mode)

**Production Recommendations:**
- Implement token-based authentication
- Send auth token in connection URL or first message
- Validate token before processing any requests

```typescript
// Connection with auth
ws://localhost:3002/?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

// Or first message
{
  "type": "authenticate",
  "id": "auth_1732281234567",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Authorization

Implement role-based access control:

```typescript
{
  "type": "execute_tool",
  "id": "exec_1732281234567",
  "data": {
    "toolName": "delete_project",
    "args": {}
  }
}

// Denied if user lacks permission
{
  "type": "execute_tool_response",
  "id": "exec_1732281234567",
  "success": false,
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "User lacks 'project:delete' permission"
  }
}
```

### Rate Limiting

Implement per-client rate limiting:

- **Chat messages**: 10/minute
- **Tool executions**: 30/minute
- **Tool list requests**: 60/minute

### Input Validation

All client inputs must be validated:

- **Message type**: Must be known/supported
- **Payload**: Must match schema
- **String lengths**: Enforce max lengths
- **Object depth**: Prevent deeply nested payloads

### TLS/WSS

Use encrypted WebSocket connections (WSS) in production:

```typescript
// Development
ws://localhost:3002

// Production
wss://daw-bridge.example.com:3002
```

---

## Versioning Strategy

### Protocol Version Format

Semantic versioning: `MAJOR.MINOR.PATCH`

- **MAJOR**: Breaking changes (incompatible)
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

### Version Negotiation

1. Client specifies supported versions in connection
2. Server responds with chosen version
3. Communication proceeds using negotiated version

```typescript
// Client connection request (HTTP upgrade headers)
Sec-WebSocket-Protocol: llm-daw-v1.0.0, llm-daw-v0.9.0

// Server response
Sec-WebSocket-Protocol: llm-daw-v1.0.0
```

### Version Compatibility Matrix

| Client Version | Server Version | Compatible? | Notes |
|---------------|----------------|-------------|-------|
| 1.0.x | 1.0.x | Yes | Full compatibility |
| 1.0.x | 1.1.x | Yes | Server has extra features |
| 1.1.x | 1.0.x | Partial | Client features unavailable |
| 1.x.x | 2.x.x | No | Breaking changes |

### Deprecation Policy

When deprecating message types:

1. **Announcement**: Mark as deprecated in docs (1 minor version)
2. **Warning**: Server logs warnings for usage (1 minor version)
3. **Removal**: Remove support in next major version

```typescript
{
  "type": "old_message_type_response",
  "id": "old_1732281234567",
  "success": true,
  "data": { ... },
  "deprecated": {
    "version": "1.2.0",
    "replacement": "new_message_type",
    "removalVersion": "2.0.0"
  }
}
```

---

## Examples

### Example 1: Complete Chat Flow

```typescript
// 1. Client connects
// Server sends connection_ack (see Connection Lifecycle)

// 2. Client sends chat message
Client → Server:
{
  "type": "chat_message",
  "id": "msg_001",
  "data": {
    "text": "Create a lofi beat at 85 BPM"
  }
}

// 3. Server acknowledges processing
Server → Client:
{
  "type": "chat_processing",
  "messageId": "msg_001",
  "status": "thinking",
  "timestamp": 1732281234567
}

// 4. Server executes tools
Server → Client:
{
  "type": "tool_execution_progress",
  "toolName": "create_track",
  "status": "running",
  "progress": 30,
  "timestamp": 1732281234680
}

// 5. Server sends final response
Server → Client:
{
  "type": "chat_message_response",
  "id": "msg_001",
  "success": true,
  "data": {
    "text": "I've created a lofi beat at 85 BPM with drums and a mellow synth pad...",
    "usage": {
      "input_tokens": 1250,
      "output_tokens": 420
    },
    "model": "claude-sonnet-4-5-20250929",
    "toolsExecuted": 5
  },
  "timestamp": 1732281235890
}
```

### Example 2: Tool Execution

```typescript
// Client requests tool list
Client → Server:
{
  "type": "get_tools",
  "id": "tools_001"
}

Server → Client:
{
  "type": "get_tools_response",
  "id": "tools_001",
  "success": true,
  "data": {
    "tools": [
      {
        "name": "create_track",
        "description": "Create a new track in Reaper",
        "inputSchema": { ... }
      },
      // ... 52 more tools
    ],
    "count": 53,
    "profile": "dsl-production"
  }
}

// Client executes specific tool
Client → Server:
{
  "type": "execute_tool",
  "id": "exec_001",
  "data": {
    "toolName": "get_project_tempo",
    "args": {}
  }
}

Server → Client:
{
  "type": "execute_tool_response",
  "id": "exec_001",
  "success": true,
  "data": {
    "content": [
      {
        "type": "text",
        "text": "120.0"
      }
    ]
  }
}
```

### Example 3: Error Handling

```typescript
// Client sends invalid message
Client → Server:
{
  "type": "chat_message",
  "id": "msg_002",
  // Missing required 'data' field
}

Server → Client:
{
  "type": "chat_message_response",
  "id": "msg_002",
  "success": false,
  "error": {
    "code": "INVALID_PAYLOAD",
    "message": "Missing required field: data",
    "details": {
      "field": "data",
      "expected": "object",
      "received": "undefined"
    },
    "retryable": false
  }
}
```

### Example 4: Batch Request

```typescript
// Client sends batch request
Client → Server:
{
  "type": "batch_request",
  "id": "batch_001",
  "data": {
    "requests": [
      {
        "type": "get_tools",
        "id": "batch_001_req_1",
        "data": {}
      },
      {
        "type": "get_server_status",
        "id": "batch_001_req_2",
        "data": {}
      },
      {
        "type": "get_history",
        "id": "batch_001_req_3",
        "data": { "limit": 10 }
      }
    ],
    "stopOnError": false
  }
}

Server → Client:
{
  "type": "batch_request_response",
  "id": "batch_001",
  "success": true,
  "data": {
    "responses": [
      {
        "type": "get_tools_response",
        "id": "batch_001_req_1",
        "success": true,
        "data": { ... }
      },
      {
        "type": "get_server_status_response",
        "id": "batch_001_req_2",
        "success": true,
        "data": { ... }
      },
      {
        "type": "get_history_response",
        "id": "batch_001_req_3",
        "success": true,
        "data": { ... }
      }
    ],
    "completed": 3,
    "failed": 0
  }
}
```

### Example 5: Heartbeat

```typescript
// Client sends ping every 30 seconds
Client → Server:
{
  "type": "ping",
  "id": "ping_1732281234567"
}

Server → Client:
{
  "type": "ping_response",
  "id": "ping_1732281234567",
  "success": true,
  "data": {
    "pong": true,
    "serverTime": 1732281234568,
    "clientCount": 3,
    "mcpConnected": true,
    "toolsAvailable": 53
  }
}
```

---

## Implementation Notes

### Client Implementation

```typescript
class LLMDAWWebSocketClient {
  private ws: WebSocket;
  private pendingRequests: Map<string, PendingRequest>;
  private eventHandlers: Map<string, EventHandler[]>;

  connect(url: string) {
    this.ws = new WebSocket(url);
    this.ws.onmessage = this.handleMessage.bind(this);
    this.ws.onclose = this.handleClose.bind(this);
  }

  async request(type: string, data?: any): Promise<any> {
    const id = this.generateId();
    const message = { type, id, data };

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(message));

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
    this.eventHandlers.get(eventType).push(handler);
  }

  private handleMessage(event: MessageEvent) {
    const message = JSON.parse(event.data);

    // Handle response to pending request
    if (message.id && this.pendingRequests.has(message.id)) {
      const { resolve, reject } = this.pendingRequests.get(message.id);
      this.pendingRequests.delete(message.id);

      if (message.success) {
        resolve(message.data);
      } else {
        reject(message.error);
      }
      return;
    }

    // Handle server event
    const handlers = this.eventHandlers.get(message.type) || [];
    handlers.forEach(handler => handler(message));
  }
}
```

### Server Implementation

The current implementation in `websocketServer.js` already follows most of this protocol. Key additions needed:

1. Add protocol version to connection acknowledgment
2. Implement batch request handling
3. Add state update event broadcasting
4. Implement error code standardization
5. Add server status endpoint

---

## Changelog

### Version 1.0.0 (2025-11-22)

- Initial protocol specification
- Connection lifecycle definition
- Core message types (chat, tools, history, state)
- Error handling standards
- Batch request support
- Security recommendations
- Versioning strategy

---

## References

- [WebSocket Protocol RFC 6455](https://tools.ietf.org/html/rfc6455)
- [Model Context Protocol Specification](https://modelcontextprotocol.io/docs)
- [Anthropic Claude API Documentation](https://docs.anthropic.com/claude/reference/messages_post)
- [JSON Schema Specification](https://json-schema.org/)

---

**End of Protocol Specification**

# WebSocket Protocol Quick Reference

**Version:** 1.0.0

This is a condensed reference for developers implementing or using the LLM DAW WebSocket protocol.

## Connection

**Endpoint:** `ws://localhost:3002` (configurable via `WS_PORT`)

**Initial handshake:**
```javascript
// Server sends immediately on connection:
{
  "type": "connection_ack",
  "version": "1.0.0",
  "clientId": "client_...",
  "capabilities": { ... }
}
```

## Message Format

**All messages:**
```typescript
{
  "type": string,           // Required
  "timestamp": number,      // Server-added
  "version"?: string        // Optional
}
```

**Requests (client → server):**
```typescript
{
  "type": string,
  "id": string,             // Required for correlation
  "data"?: object
}
```

**Responses (server → client):**
```typescript
{
  "type": string,
  "id": string,             // Matches request
  "success": boolean,
  "data": object | null,
  "error": ErrorPayload | null
}
```

**Events (server → client, no request):**
```typescript
{
  "type": string,
  "data": object
}
```

## Message Types Reference

### Connection

| Type | Direction | Purpose |
|------|-----------|---------|
| `connection_ack` | S→C | Connection established |
| `disconnect` | Both | Graceful disconnect |
| `ping` | C→S | Heartbeat request |
| `ping_response` | S→C | Heartbeat response |

### Chat

| Type | Direction | Purpose |
|------|-----------|---------|
| `chat_message` | C→S | Send message to Claude |
| `chat_message_response` | S→C | Claude's response |
| `chat_processing` | S→C Event | Processing status |

### Tools

| Type | Direction | Purpose |
|------|-----------|---------|
| `get_tools` | C→S | List available MCP tools |
| `get_tools_response` | S→C | Tool list |
| `execute_tool` | C→S | Execute specific tool |
| `execute_tool_response` | S→C | Tool result |
| `tool_execution_progress` | S→C Event | Tool progress |

### History

| Type | Direction | Purpose |
|------|-----------|---------|
| `get_history` | C→S | Fetch conversation history |
| `get_history_response` | S→C | History data |
| `clear_history` | C→S | Clear conversation |
| `clear_history_response` | S→C | Confirmation |

### State

| Type | Direction | Purpose |
|------|-----------|---------|
| `get_server_status` | C→S | Request server status |
| `get_server_status_response` | S→C | Server status data |
| `state_update` | S→C Event | State change notification |

### Batch

| Type | Direction | Purpose |
|------|-----------|---------|
| `batch_request` | C→S | Multiple requests at once |
| `batch_request_response` | S→C | All responses |

## Error Codes

| Code | Retryable | Description |
|------|-----------|-------------|
| `INVALID_MESSAGE` | No | Malformed JSON |
| `UNKNOWN_MESSAGE_TYPE` | No | Unknown type |
| `INVALID_PAYLOAD` | No | Invalid data |
| `MCP_DISCONNECTED` | Yes | MCP not connected |
| `MCP_TOOL_NOT_FOUND` | No | Tool doesn't exist |
| `MCP_TOOL_EXECUTION_FAILED` | Yes | Tool failed |
| `CLAUDE_API_ERROR` | Yes | Claude API error |
| `CLAUDE_RATE_LIMIT` | Yes | Rate limit hit |
| `INTERNAL_ERROR` | Yes | Server error |
| `TIMEOUT` | Yes | Operation timeout |

## Common Operations

### Send Chat Message

**Request:**
```json
{
  "type": "chat_message",
  "id": "msg_123",
  "data": {
    "text": "Create a lofi beat at 85 BPM"
  }
}
```

**Response:**
```json
{
  "type": "chat_message_response",
  "id": "msg_123",
  "success": true,
  "data": {
    "text": "I've created...",
    "usage": { "input_tokens": 100, "output_tokens": 50 },
    "model": "claude-sonnet-4-5-20250929",
    "toolsExecuted": 2
  },
  "error": null
}
```

### Get Tools

**Request:**
```json
{
  "type": "get_tools",
  "id": "tools_123"
}
```

**Response:**
```json
{
  "type": "get_tools_response",
  "id": "tools_123",
  "success": true,
  "data": {
    "tools": [ /* array of tool definitions */ ],
    "count": 53,
    "profile": "dsl-production"
  },
  "error": null
}
```

### Execute Tool

**Request:**
```json
{
  "type": "execute_tool",
  "id": "exec_123",
  "data": {
    "toolName": "get_project_tempo",
    "args": {}
  }
}
```

**Response:**
```json
{
  "type": "execute_tool_response",
  "id": "exec_123",
  "success": true,
  "data": {
    "content": [
      { "type": "text", "text": "120.0" }
    ]
  },
  "error": null
}
```

### Ping (Heartbeat)

**Request:**
```json
{
  "type": "ping",
  "id": "ping_123"
}
```

**Response:**
```json
{
  "type": "ping_response",
  "id": "ping_123",
  "success": true,
  "data": {
    "pong": true,
    "serverTime": 1732281234568,
    "clientCount": 1,
    "mcpConnected": true,
    "toolsAvailable": 53
  },
  "error": null
}
```

### Batch Request

**Request:**
```json
{
  "type": "batch_request",
  "id": "batch_123",
  "data": {
    "requests": [
      { "type": "get_tools", "id": "b1" },
      { "type": "get_server_status", "id": "b2" }
    ],
    "stopOnError": false
  }
}
```

**Response:**
```json
{
  "type": "batch_request_response",
  "id": "batch_123",
  "success": true,
  "data": {
    "responses": [
      { "type": "get_tools_response", "id": "b1", "success": true, "data": {...} },
      { "type": "get_server_status_response", "id": "b2", "success": true, "data": {...} }
    ],
    "completed": 2,
    "failed": 0
  },
  "error": null
}
```

## Client Implementation Checklist

### Connection
- [ ] Establish WebSocket connection
- [ ] Handle `connection_ack` message
- [ ] Store `clientId` and protocol `version`
- [ ] Validate protocol version compatibility

### Request-Response
- [ ] Generate unique IDs for requests
- [ ] Correlate responses with requests by ID
- [ ] Implement request timeout (30s default)
- [ ] Handle both success and error responses

### Event Handling
- [ ] Register event handlers for server events
- [ ] Handle `chat_processing` events
- [ ] Handle `tool_execution_progress` events
- [ ] Handle `state_update` events

### Error Handling
- [ ] Check `response.success` field
- [ ] Parse error codes and messages
- [ ] Implement retry logic for retryable errors
- [ ] Respect `retryAfter` delay

### Heartbeat
- [ ] Send ping every 30 seconds
- [ ] Track last successful pong
- [ ] Detect connection timeout (35s without pong)
- [ ] Trigger reconnection on timeout

### Reconnection
- [ ] Detect disconnection
- [ ] Implement exponential backoff
- [ ] Add jitter to backoff delays
- [ ] Limit maximum reconnection attempts
- [ ] Sync state after reconnection

### State Management
- [ ] Listen for `state_update` events
- [ ] Update local state accordingly
- [ ] Request full state on reconnection
- [ ] Handle optimistic updates

## Server Implementation Checklist

### Connection Handling
- [ ] Accept WebSocket connections
- [ ] Send `connection_ack` immediately
- [ ] Generate unique client IDs
- [ ] Track connected clients

### Message Handling
- [ ] Parse and validate JSON messages
- [ ] Route messages to appropriate handlers
- [ ] Validate message structure and payload
- [ ] Generate proper responses

### Error Handling
- [ ] Catch all handler exceptions
- [ ] Create structured error responses
- [ ] Use standard error codes
- [ ] Include retry guidance

### Event Broadcasting
- [ ] Implement broadcast mechanism
- [ ] Send events to all connected clients
- [ ] Don't require acknowledgment

### Heartbeat
- [ ] Implement server-side ping/pong
- [ ] Detect dead connections
- [ ] Close timed-out connections

### Cleanup
- [ ] Handle client disconnection
- [ ] Remove from client list
- [ ] Clean up resources
- [ ] Implement graceful shutdown

## TypeScript Types

Import types from `bridge/types/websocket-protocol.d.ts`:

```typescript
import type {
  WebSocketMessage,
  ClientRequest,
  ServerResponse,
  ServerEvent,
  ChatMessageRequest,
  ChatMessageResponse,
  GetToolsRequest,
  GetToolsResponse,
  ErrorCode,
  ErrorPayload,
} from './types/websocket-protocol';
```

## Constants

```typescript
PROTOCOL_VERSION = '1.0.0'
DEFAULT_WS_PORT = 3002
HEARTBEAT_INTERVAL = 30000  // 30 seconds
REQUEST_TIMEOUT = 30000     // 30 seconds
MAX_MESSAGE_SIZE = 1048576  // 1 MB
```

## Rate Limits

| Operation | Limit |
|-----------|-------|
| Chat messages | 10/minute |
| Tool executions | 30/minute |
| Tool list requests | 60/minute |

## Testing Commands

### Using wscat

```bash
# Install wscat
npm install -g wscat

# Connect
wscat -c ws://localhost:3002

# Send ping
{"type":"ping","id":"test_1"}

# Get tools
{"type":"get_tools","id":"test_2"}

# Send chat message
{"type":"chat_message","id":"test_3","data":{"text":"Hello"}}
```

### Using JavaScript

```javascript
const ws = new WebSocket('ws://localhost:3002');

ws.onmessage = (event) => {
  console.log('Received:', JSON.parse(event.data));
};

ws.onopen = () => {
  // Send ping
  ws.send(JSON.stringify({
    type: 'ping',
    id: 'test_1'
  }));
};
```

## Debugging Tips

### Enable Verbose Logging

```bash
# Server
DEBUG=ws:* node bridge/src/server.js

# Client
localStorage.setItem('debug', 'websocket:*');
```

### Monitor Messages

```javascript
// Client-side message logger
const originalSend = WebSocket.prototype.send;
WebSocket.prototype.send = function(data) {
  console.log('→ Sending:', JSON.parse(data));
  return originalSend.call(this, data);
};

ws.onmessage = (event) => {
  console.log('← Received:', JSON.parse(event.data));
};
```

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Connection refused | Server not running | Start bridge server |
| Protocol version mismatch | Client/server versions differ | Update client or server |
| Message timeout | No response in 30s | Check server logs |
| Invalid message error | Malformed JSON | Validate message structure |
| MCP disconnected error | Reaper not running | Start Reaper DAW |

## Resources

- **Full Protocol Spec:** `bridge/docs/WEBSOCKET_PROTOCOL.md`
- **Message Flows:** `bridge/docs/MESSAGE_FLOWS.md`
- **Migration Guide:** `bridge/docs/MIGRATION_GUIDE.md`
- **Type Definitions:** `bridge/types/websocket-protocol.d.ts`

---

**Quick Reference v1.0.0**

# WebSocket Protocol Message Flows

**Version:** 1.0.0

This document provides visual representations and detailed explanations of common message flows in the LLM DAW WebSocket protocol.

## Table of Contents

1. [Connection Flow](#connection-flow)
2. [Simple Request-Response](#simple-request-response)
3. [Chat Flow with Tool Execution](#chat-flow-with-tool-execution)
4. [Error Handling Flow](#error-handling-flow)
5. [State Synchronization Flow](#state-synchronization-flow)
6. [Batch Request Flow](#batch-request-flow)
7. [Heartbeat Flow](#heartbeat-flow)
8. [Reconnection Flow](#reconnection-flow)
9. [Complete Session Flow](#complete-session-flow)

---

## Connection Flow

### Sequence Diagram

```
Client                          Server
  |                               |
  |------ WebSocket Connect ----->|
  |                               |
  |<----- connection_ack ---------|
  |       (clientId, version)     |
  |                               |
  |  Client stores clientId and   |
  |  negotiated protocol version  |
  |                               |
```

### Messages

**1. Client initiates WebSocket connection**

```typescript
// No message - standard WebSocket handshake
```

**2. Server sends connection acknowledgment**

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

### Implementation Notes

- Server generates unique clientId per connection
- Client should validate protocol version compatibility
- Client should store capabilities for feature detection

---

## Simple Request-Response

### Sequence Diagram

```
Client                          Server
  |                               |
  |------- get_tools request ---->|
  |                               |
  |                         [Fetch tools from MCP]
  |                               |
  |<--- get_tools_response -------|
  |                               |
```

### Messages

**1. Client requests tool list**

```json
{
  "type": "get_tools",
  "id": "tools_1732281234567",
  "timestamp": 1732281234567
}
```

**2. Server responds with tools**

```json
{
  "type": "get_tools_response",
  "id": "tools_1732281234567",
  "success": true,
  "data": {
    "tools": [
      {
        "name": "create_track",
        "description": "Create a new track in Reaper",
        "inputSchema": {
          "type": "object",
          "properties": {
            "name": { "type": "string" }
          },
          "required": ["name"]
        }
      }
      // ... more tools
    ],
    "count": 53,
    "profile": "dsl-production"
  },
  "error": null,
  "timestamp": 1732281234890
}
```

### Key Points

- Every request has a unique `id`
- Response includes same `id` for correlation
- Response always has `success`, `data`, and `error` fields
- Server adds `timestamp` to all messages

---

## Chat Flow with Tool Execution

### Sequence Diagram

```
Client                          Server                       Claude API          MCP
  |                               |                               |                |
  |---- chat_message request ---->|                               |                |
  |                               |                               |                |
  |<--- chat_processing event ----|                               |                |
  |     (status: thinking)        |                               |                |
  |                               |                               |                |
  |                               |------ Claude API request ---->|                |
  |                               |                               |                |
  |                               |<----- Tool use response ------|                |
  |                               |       (create_track, add_midi)|                |
  |                               |                               |                |
  |<--- tool_execution_progress --|                               |                |
  |     (create_track, 30%)       |                               |                |
  |                               |                               |                |
  |                               |--------------------------------|--------------->|
  |                               |         Execute: create_track                  |
  |                               |<-----------------------------------------------|
  |                               |                               |                |
  |<--- tool_execution_progress --|                               |                |
  |     (create_track, 100%)      |                               |                |
  |                               |                               |                |
  |                               |--------------------------------|--------------->|
  |                               |           Execute: add_midi                    |
  |                               |<-----------------------------------------------|
  |                               |                               |                |
  |                               |------ Tool results to Claude --|                |
  |                               |                               |                |
  |                               |<----- Final response ---------|                |
  |                               |                               |                |
  |<-- chat_message_response -----|                               |                |
  |    (text, usage, tools: 2)    |                               |                |
  |                               |                               |                |
```

### Messages

**1. Client sends chat message**

```json
{
  "type": "chat_message",
  "id": "msg_1732281234567",
  "data": {
    "text": "Create a lofi beat at 85 BPM with drums and piano",
    "context": null
  },
  "timestamp": 1732281234567
}
```

**2. Server sends processing event**

```json
{
  "type": "chat_processing",
  "messageId": "msg_1732281234567",
  "status": "thinking",
  "progress": {
    "currentStep": 1,
    "totalSteps": 3,
    "description": "Analyzing your request..."
  },
  "timestamp": 1732281234650
}
```

**3. Server sends tool execution progress**

```json
{
  "type": "tool_execution_progress",
  "toolName": "create_track",
  "executionId": "exec_001",
  "status": "running",
  "progress": 30,
  "message": "Creating drum track...",
  "timestamp": 1732281234780
}
```

**4. Server sends final response**

```json
{
  "type": "chat_message_response",
  "id": "msg_1732281234567",
  "success": true,
  "data": {
    "text": "I've created a lofi beat at 85 BPM! Here's what I made:\n\n1. **Drum Track**: Simple kick-snare pattern on beats 1 and 3 (kick), 2 and 4 (snare)\n2. **Piano Track**: Mellow chord progression in C minor\n\nThe tracks are ready to play. Let me know if you'd like any adjustments!",
    "usage": {
      "input_tokens": 1250,
      "output_tokens": 420
    },
    "model": "claude-sonnet-4-5-20250929",
    "toolsExecuted": 5
  },
  "error": null,
  "timestamp": 1732281235890
}
```

### Key Points

- Server sends events during processing (non-blocking)
- Client can show progress UI based on events
- Final response includes tool execution count
- Events don't require client acknowledgment

---

## Error Handling Flow

### Sequence Diagram

```
Client                          Server
  |                               |
  |--- execute_tool request ----->|
  |   (non-existent tool)         |
  |                               |
  |                         [Validate tool name]
  |                         [Tool not found]
  |                               |
  |<-- execute_tool_response -----|
  |    (success: false, error)    |
  |                               |
  | Client checks error.retryable |
  | and decides whether to retry  |
  |                               |
```

### Messages

**1. Client requests invalid tool**

```json
{
  "type": "execute_tool",
  "id": "exec_1732281234567",
  "data": {
    "toolName": "non_existent_tool",
    "args": {}
  },
  "timestamp": 1732281234567
}
```

**2. Server responds with error**

```json
{
  "type": "execute_tool_response",
  "id": "exec_1732281234567",
  "success": false,
  "data": null,
  "error": {
    "code": "MCP_TOOL_NOT_FOUND",
    "message": "MCP tool not found: non_existent_tool",
    "details": {
      "toolName": "non_existent_tool"
    },
    "retryable": false
  },
  "timestamp": 1732281234590
}
```

### Error Types

#### Non-Retryable Errors

```json
{
  "error": {
    "code": "INVALID_PAYLOAD",
    "message": "Invalid payload: missing or invalid field 'data.text'",
    "details": {
      "field": "data.text",
      "expected": "string",
      "received": "undefined"
    },
    "retryable": false
  }
}
```

#### Retryable Errors

```json
{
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
  }
}
```

### Client Error Handling Pattern

```typescript
try {
  const response = await client.request('chat_message', {
    text: 'Create a beat',
  });
  // Handle success
} catch (error) {
  if (error.retryable) {
    // Show "Retry" button
    if (error.retryAfter) {
      // Wait specified time
      await sleep(error.retryAfter);
      // Retry request
    }
  } else {
    // Show error to user
    alert(error.message);
  }
}
```

---

## State Synchronization Flow

### Sequence Diagram

```
Client A        Client B        Server                    MCP
  |               |               |                         |
  |               |               |-------- Connect ------->|
  |               |               |<------- Connected ------|
  |               |               |                         |
  |               |<--- state_update event ------------------|
  |<------------- state_update event ----------------------|
  |               |     (mcpConnected: true)                |
  |               |                                         |
  | UI updates    | UI updates                              |
  | to show MCP   | to show MCP                             |
  | connected     | connected                               |
  |               |                                         |
```

### Messages

**1. Server broadcasts state update**

```json
{
  "type": "state_update",
  "updateType": "connection",
  "data": {
    "mcpConnected": true,
    "toolCount": 53
  },
  "timestamp": 1732281234567
}
```

**2. Clients update UI accordingly**

```typescript
client.on('state_update', (event) => {
  if (event.updateType === 'connection') {
    setMCPConnected(event.data.mcpConnected);
    setToolCount(event.data.toolCount);
  }
});
```

### State Update Types

#### Connection State

```json
{
  "type": "state_update",
  "updateType": "connection",
  "data": {
    "mcpConnected": false,
    "toolCount": 0
  }
}
```

#### Processing State

```json
{
  "type": "state_update",
  "updateType": "processing",
  "data": {
    "processingMessage": true,
    "messageId": "msg_123"
  }
}
```

#### Tools State

```json
{
  "type": "state_update",
  "updateType": "tools",
  "data": {
    "toolCount": 53,
    "profile": "dsl-production"
  }
}
```

---

## Batch Request Flow

### Sequence Diagram

```
Client                          Server
  |                               |
  |------ batch_request --------->|
  |   [get_tools, get_status,     |
  |    get_history]               |
  |                               |
  |                         [Execute request 1]
  |                         [Execute request 2]
  |                         [Execute request 3]
  |                               |
  |<--- batch_request_response ---|
  |     [response1, response2,    |
  |      response3]               |
  |                               |
```

### Messages

**1. Client sends batch request**

```json
{
  "type": "batch_request",
  "id": "batch_1732281234567",
  "data": {
    "requests": [
      {
        "type": "get_tools",
        "id": "batch_req_1",
        "data": {}
      },
      {
        "type": "get_server_status",
        "id": "batch_req_2",
        "data": {}
      },
      {
        "type": "get_history",
        "id": "batch_req_3",
        "data": { "limit": 10 }
      }
    ],
    "stopOnError": false
  },
  "timestamp": 1732281234567
}
```

**2. Server responds with all results**

```json
{
  "type": "batch_request_response",
  "id": "batch_1732281234567",
  "success": true,
  "data": {
    "responses": [
      {
        "type": "get_tools_response",
        "id": "batch_req_1",
        "success": true,
        "data": { "tools": [...], "count": 53 },
        "error": null
      },
      {
        "type": "get_server_status_response",
        "id": "batch_req_2",
        "success": true,
        "data": { "version": "1.0.0", ... },
        "error": null
      },
      {
        "type": "get_history_response",
        "id": "batch_req_3",
        "success": true,
        "data": { "history": [...], "hasMore": false },
        "error": null
      }
    ],
    "completed": 3,
    "failed": 0
  },
  "error": null,
  "timestamp": 1732281235890
}
```

### Use Cases

**1. App initialization - load all data at once**

```typescript
const response = await client.request('batch_request', {
  requests: [
    { type: 'get_tools', id: 'init_1' },
    { type: 'get_server_status', id: 'init_2' },
    { type: 'get_history', id: 'init_3', data: { limit: 20 } },
  ],
});

// Process all responses
response.responses.forEach((res) => {
  if (res.success) {
    // Handle each response
  }
});
```

**2. Parallel operations**

```typescript
// Execute multiple tools simultaneously
await client.request('batch_request', {
  requests: [
    { type: 'execute_tool', id: 'batch_tool_1', data: { toolName: 'get_tempo' } },
    { type: 'execute_tool', id: 'batch_tool_2', data: { toolName: 'get_time_signature' } },
    { type: 'execute_tool', id: 'batch_tool_3', data: { toolName: 'get_track_count' } },
  ],
  stopOnError: true, // Stop if any fails
});
```

---

## Heartbeat Flow

### Sequence Diagram

```
Client                          Server
  |                               |
  |        [Every 30 seconds]     |
  |                               |
  |--------- ping request ------->|
  |                               |
  |<------ ping_response ---------|
  |                               |
  |  Client updates last_pong     |
  |  timestamp                    |
  |                               |
  |        [30 seconds later]     |
  |                               |
  |--------- ping request ------->|
  |                               |
  |         [No response]         |
  |                               |
  |  Client detects timeout       |
  |  after 5 seconds              |
  |                               |
  |  Client attempts reconnect    |
  |                               |
```

### Messages

**1. Client sends ping**

```json
{
  "type": "ping",
  "id": "ping_1732281234567",
  "timestamp": 1732281234567
}
```

**2. Server responds with pong**

```json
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
  },
  "error": null,
  "timestamp": 1732281234568
}
```

### Implementation Pattern

```typescript
class WebSocketClient {
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private lastPong: number = Date.now();

  startHeartbeat() {
    this.heartbeatInterval = setInterval(async () => {
      try {
        const response = await this.request('ping');
        this.lastPong = Date.now();

        // Update UI with server info
        this.emit('server_status', {
          clientCount: response.clientCount,
          mcpConnected: response.mcpConnected,
          toolsAvailable: response.toolsAvailable,
        });
      } catch (error) {
        console.error('Ping failed:', error);

        // Check if timeout
        if (Date.now() - this.lastPong > 35000) {
          console.error('Connection timeout - reconnecting');
          this.reconnect();
        }
      }
    }, 30000);
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
  }
}
```

---

## Reconnection Flow

### Sequence Diagram

```
Client                          Server
  |                               |
  |  Active connection            |
  |<----------------------------->|
  |                               |
  |         [Connection lost]     |
  |           (network issue)     |
  |                               |
  |  Client detects disconnect    |
  |                               |
  |  Wait 1 second                |
  |                               |
  |------ Reconnect attempt 1 --->|
  |         [Fails]               |
  |                               |
  |  Wait 2 seconds (exponential) |
  |                               |
  |------ Reconnect attempt 2 --->|
  |         [Fails]               |
  |                               |
  |  Wait 4 seconds               |
  |                               |
  |------ Reconnect attempt 3 --->|
  |<----- connection_ack ---------|
  |                               |
  |  Reconnected successfully     |
  |                               |
  |-- get_server_status request ->|
  |<- get_server_status_response -|
  |                               |
  |  State synchronized           |
  |                               |
```

### Implementation Pattern

```typescript
class WebSocketClient {
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second

  private async handleDisconnect() {
    console.log('WebSocket disconnected');

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      this.emit('reconnect_failed');
      return;
    }

    // Exponential backoff with jitter
    const delay =
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts) +
      Math.random() * 1000;

    console.log(
      `Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1}/${
        this.maxReconnectAttempts
      })...`
    );

    await sleep(delay);

    try {
      this.reconnectAttempts++;
      await this.connect();

      // Success - reset counter
      this.reconnectAttempts = 0;
      console.log('Reconnected successfully');

      // Sync state after reconnection
      await this.syncState();
    } catch (error) {
      console.error('Reconnection failed:', error);
      // Will retry via onclose handler
    }
  }

  private async syncState() {
    // Request current server state
    const status = await this.request('get_server_status');

    // Update local state
    this.emit('state_synced', status);

    // Optionally refresh other data
    const tools = await this.request('get_tools');
    this.emit('tools_updated', tools);
  }
}
```

---

## Complete Session Flow

### High-Level Flow

```
1. Connection Establishment
   ↓
2. Initial Data Loading (batch request)
   ↓
3. Active Usage
   - Chat messages
   - Tool executions
   - State updates
   - Heartbeats
   ↓
4. Graceful Disconnection
```

### Detailed Message Sequence

```
Client                          Server
  |                               |
  |------ WebSocket Connect ----->|
  |<----- connection_ack ---------|
  |                               |
  |------ batch_request --------->|
  |  [get_tools, get_status,      |
  |   get_history]                |
  |<--- batch_request_response ---|
  |                               |
  | UI renders with initial data  |
  |                               |
  |---- chat_message request ---->|
  |<--- chat_processing event ----|
  |<--- tool_execution_progress --|
  |<--- chat_message_response ----|
  |                               |
  |--------- ping request ------->|
  |<------ ping_response ---------|
  |                               |
  |--- execute_tool request ----->|
  |<-- execute_tool_response -----|
  |                               |
  |-- get_history request ------->|
  |<- get_history_response -------|
  |                               |
  |                         [MCP disconnects]
  |<---- state_update event ------|
  |      (mcpConnected: false)    |
  |                               |
  | UI shows "Reaper disconnected"|
  |                               |
  |                         [MCP reconnects]
  |<---- state_update event ------|
  |      (mcpConnected: true)     |
  |                               |
  | UI shows "Reaper connected"   |
  |                               |
  |                         [User closes app]
  |                               |
  |------- disconnect message --->|
  |      (reason: client_requested)|
  |                               |
  |<----- WebSocket close --------|
  |                               |
```

### Full TypeScript Example

```typescript
import { LLMDAWWebSocketClient } from './lib/websocket-client';

async function main() {
  // 1. Connect
  const client = new LLMDAWWebSocketClient('ws://localhost:3002');
  const connectionAck = await client.connect();

  console.log(`Connected with protocol version ${connectionAck.version}`);
  console.log(`Client ID: ${connectionAck.clientId}`);

  // 2. Load initial data
  const initData = await client.request('batch_request', {
    requests: [
      { type: 'get_tools', id: 'init_1' },
      { type: 'get_server_status', id: 'init_2' },
      { type: 'get_history', id: 'init_3', data: { limit: 20 } },
    ],
  });

  console.log(`Loaded ${initData.responses[0].data.count} tools`);

  // 3. Setup event listeners
  client.on('chat_processing', (event) => {
    console.log(`Processing: ${event.status} - ${event.progress.description}`);
  });

  client.on('state_update', (event) => {
    console.log(`State update: ${event.updateType}`, event.data);
  });

  // 4. Send chat message
  const chatResponse = await client.request('chat_message', {
    text: 'Create a lofi beat at 85 BPM',
  });

  console.log(`Claude: ${chatResponse.text}`);
  console.log(`Tools executed: ${chatResponse.toolsExecuted}`);

  // 5. Execute tool directly
  const toolResult = await client.request('execute_tool', {
    toolName: 'get_project_tempo',
    args: {},
  });

  console.log('Current tempo:', toolResult.content[0].text);

  // 6. Get conversation history
  const history = await client.request('get_history', {
    limit: 10,
  });

  console.log(`History: ${history.history.length} messages`);

  // 7. Graceful disconnect
  client.disconnect();
}

main().catch(console.error);
```

---

## Common Patterns

### Pattern 1: Request with Loading State

```typescript
async function sendChatMessage(text: string) {
  setLoading(true);
  setProgress({ step: 0, total: 3, message: 'Sending message...' });

  try {
    // Listen for progress events
    const progressHandler = (event: ChatProcessingEvent) => {
      setProgress({
        step: event.progress.currentStep,
        total: event.progress.totalSteps,
        message: event.progress.description,
      });
    };
    client.on('chat_processing', progressHandler);

    // Send request
    const response = await client.request('chat_message', { text });

    // Cleanup listener
    client.off('chat_processing', progressHandler);

    // Update UI with response
    setMessages((prev) => [...prev, { role: 'assistant', text: response.text }]);
  } catch (error) {
    handleError(error);
  } finally {
    setLoading(false);
  }
}
```

### Pattern 2: Error Handling with Retry

```typescript
async function requestWithRetry<T>(
  type: string,
  data: any,
  maxRetries = 3
): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await client.request(type, data);
    } catch (error) {
      if (!error.retryable || attempt >= maxRetries) {
        throw error;
      }

      console.log(`Attempt ${attempt} failed, retrying...`);

      if (error.retryAfter) {
        await sleep(error.retryAfter);
      } else {
        await sleep(1000 * attempt); // Exponential backoff
      }
    }
  }

  throw new Error('Max retries exceeded');
}
```

### Pattern 3: Real-time State Sync

```typescript
function setupStateSync() {
  client.on('state_update', (event) => {
    switch (event.updateType) {
      case 'connection':
        store.dispatch(
          updateMCPStatus({
            connected: event.data.mcpConnected,
            toolCount: event.data.toolCount,
          })
        );
        break;

      case 'processing':
        store.dispatch(
          updateProcessingStatus({
            processing: event.data.processingMessage,
            messageId: event.data.messageId,
          })
        );
        break;

      case 'tools':
        store.dispatch(
          updateToolCount(event.data.toolCount)
        );
        break;
    }
  });
}
```

---

**End of Message Flows Documentation**

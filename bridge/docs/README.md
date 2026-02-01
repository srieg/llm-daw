# LLM DAW Bridge WebSocket Protocol Documentation

**Version:** 1.0.0
**Status:** Production Ready
**Last Updated:** 2025-11-22

## Overview

This directory contains the complete WebSocket protocol specification for the LLM DAW bridge server, which enables real-time bidirectional communication between the React web UI client and the Node.js bridge server that orchestrates Claude AI and Reaper DAW integration.

## Documentation Structure

### Core Documentation

1. **[WEBSOCKET_PROTOCOL.md](./WEBSOCKET_PROTOCOL.md)** - Complete Protocol Specification
   - Formal protocol definition
   - All message types with schemas
   - Error handling standards
   - Security considerations
   - Versioning strategy
   - **Start here for complete understanding**

2. **[websocket-protocol.d.ts](../types/websocket-protocol.d.ts)** - TypeScript Type Definitions
   - Complete type safety for both client and server
   - Request/response type mappings
   - Type guards and utility types
   - Constants and enums
   - **Use this for TypeScript implementations**

3. **[MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md)** - Migration Guide
   - Step-by-step migration from current implementation
   - Breaking changes documentation
   - Server and client update instructions
   - Testing strategy
   - Rollback plan
   - **Follow this to upgrade existing code**

4. **[MESSAGE_FLOWS.md](./MESSAGE_FLOWS.md)** - Message Flow Examples
   - Visual sequence diagrams
   - Complete examples for common operations
   - Implementation patterns
   - Real-world scenarios
   - **Reference this for understanding interactions**

5. **[QUICK_REFERENCE.md](./QUICK_REFERENCE.md)** - Quick Reference Guide
   - Condensed cheat sheet
   - Common operations
   - Error codes
   - Implementation checklists
   - **Keep this handy during development**

## Quick Start

### For New Implementations

1. Read **WEBSOCKET_PROTOCOL.md** to understand the protocol
2. Import types from **websocket-protocol.d.ts**
3. Reference **MESSAGE_FLOWS.md** for implementation patterns
4. Use **QUICK_REFERENCE.md** as a cheat sheet

### For Existing Code Migration

1. Review **MIGRATION_GUIDE.md** for breaking changes
2. Follow the phase-by-phase migration steps
3. Test using the provided test strategy
4. Reference **QUICK_REFERENCE.md** for updated APIs

### For Quick Questions

1. Check **QUICK_REFERENCE.md** first
2. Look up specific flows in **MESSAGE_FLOWS.md**
3. Refer to **WEBSOCKET_PROTOCOL.md** for details

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     React Web UI (Client)                    │
│                                                               │
│  - User Interface                                             │
│  - WebSocket Client                                           │
│  - State Management                                           │
└────────────────────────┬─────────────────────────────────────┘
                         │
                         │ WebSocket Protocol v1.0.0
                         │ (This Documentation)
                         │
┌────────────────────────▼─────────────────────────────────────┐
│              Node.js Bridge Server (Server)                   │
│                                                               │
│  ┌──────────────────┐  ┌──────────────────┐                 │
│  │  WebSocket       │  │  Claude          │                 │
│  │  Server          │──│  Controller      │                 │
│  └──────────────────┘  └────────┬─────────┘                 │
│                                  │                            │
│                         ┌────────▼─────────┐                 │
│                         │  MCP Client      │                 │
│                         └────────┬─────────┘                 │
└──────────────────────────────────┼──────────────────────────┘
                                   │
                                   │ MCP Protocol
                                   │
                         ┌─────────▼──────────┐
                         │  Reaper DAW        │
                         │  (via MCP Server)  │
                         └────────────────────┘
```

## Protocol Features

### Core Features

- ✅ **Request-Response Pattern**: Every client request receives a correlated response
- ✅ **Server Push Events**: Server can push state updates without client request
- ✅ **Type Safety**: Complete TypeScript type definitions
- ✅ **Error Handling**: Comprehensive error codes with retry guidance
- ✅ **Heartbeat**: Automatic connection health monitoring
- ✅ **Batch Requests**: Execute multiple operations in single message
- ✅ **Protocol Versioning**: Semantic versioning with capability negotiation

### Advanced Features

- ✅ **State Synchronization**: Automatic state updates to all connected clients
- ✅ **Progress Events**: Real-time progress updates for long-running operations
- ✅ **Reconnection**: Automatic reconnection with exponential backoff
- ✅ **History Management**: Conversation history with pagination
- ✅ **Tool Discovery**: Dynamic MCP tool listing
- ✅ **Direct Tool Execution**: Testing and debugging support

## Message Type Summary

### Connection Management
- `connection_ack` - Initial connection acknowledgment
- `disconnect` - Graceful disconnection
- `ping` / `ping_response` - Heartbeat

### AI Chat
- `chat_message` / `chat_message_response` - Claude conversation
- `chat_processing` - Processing status events

### MCP Tools
- `get_tools` / `get_tools_response` - Tool discovery
- `execute_tool` / `execute_tool_response` - Tool execution
- `tool_execution_progress` - Tool progress events

### History
- `get_history` / `get_history_response` - Fetch conversation history
- `clear_history` / `clear_history_response` - Clear history

### State
- `get_server_status` / `get_server_status_response` - Server status
- `state_update` - State change events

### Batch Operations
- `batch_request` / `batch_request_response` - Multiple requests

See **[WEBSOCKET_PROTOCOL.md](./WEBSOCKET_PROTOCOL.md)** for complete details on each message type.

## Error Handling

All errors follow a standard format with:

- **Error Code**: Machine-readable identifier (e.g., `MCP_DISCONNECTED`)
- **Message**: Human-readable description
- **Details**: Contextual information
- **Retryable**: Boolean indicating if operation can be retried
- **Retry After**: Optional delay before retry (milliseconds)

### Standard Error Codes

| Code | Retryable | Description |
|------|-----------|-------------|
| `INVALID_MESSAGE` | No | Malformed message |
| `UNKNOWN_MESSAGE_TYPE` | No | Unknown message type |
| `MCP_DISCONNECTED` | Yes | MCP server not connected |
| `CLAUDE_API_ERROR` | Yes | Claude API error |
| `CLAUDE_RATE_LIMIT` | Yes | Rate limit exceeded |
| `INTERNAL_ERROR` | Yes | Server error |

See **[WEBSOCKET_PROTOCOL.md](./WEBSOCKET_PROTOCOL.md#error-handling)** for all error codes.

## Implementation Examples

### Client Implementation (TypeScript)

```typescript
import { LLMDAWWebSocketClient } from './lib/websocket-client';

// Connect
const client = new LLMDAWWebSocketClient('ws://localhost:3002');
await client.connect();

// Send chat message
const response = await client.request('chat_message', {
  text: 'Create a lofi beat at 85 BPM'
});

console.log(response.text);

// Listen for events
client.on('chat_processing', (event) => {
  console.log(`Processing: ${event.status}`);
});

client.on('state_update', (event) => {
  console.log('State updated:', event.data);
});
```

### Server Implementation (JavaScript)

```javascript
import { BridgeWebSocketServer } from './websocketServer.js';

const wsServer = new BridgeWebSocketServer(3002);

// Register message handler
wsServer.on('chat_message', async (ws, message) => {
  const response = await claudeController.sendMessage(message.data.text);

  return {
    text: response.text,
    usage: response.usage,
    model: response.model,
    toolsExecuted: response.toolsExecuted
  };
});

wsServer.start();
```

See **[MESSAGE_FLOWS.md](./MESSAGE_FLOWS.md)** for complete examples.

## Testing

### Manual Testing with wscat

```bash
# Install wscat
npm install -g wscat

# Connect
wscat -c ws://localhost:3002

# Send messages
{"type":"ping","id":"test_1"}
{"type":"get_tools","id":"test_2"}
{"type":"chat_message","id":"test_3","data":{"text":"Hello"}}
```

### Automated Testing

See **[MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md#testing-strategy)** for complete testing strategy including:
- Unit tests
- Integration tests
- Manual testing checklist

## Security Considerations

### Current Implementation

- ⚠️ **No authentication** - Development mode only
- ⚠️ **No encryption** - Use WSS in production
- ⚠️ **No rate limiting** - Recommendations provided

### Production Recommendations

- ✅ Implement token-based authentication
- ✅ Use WSS (encrypted WebSocket)
- ✅ Implement per-client rate limiting
- ✅ Validate all client inputs
- ✅ Implement role-based access control

See **[WEBSOCKET_PROTOCOL.md](./WEBSOCKET_PROTOCOL.md#security-considerations)** for detailed security guidelines.

## Versioning

The protocol uses semantic versioning: `MAJOR.MINOR.PATCH`

- **MAJOR**: Breaking changes (incompatible with previous versions)
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

**Current Version:** `1.0.0`

### Version Negotiation

1. Client specifies supported versions in connection
2. Server responds with chosen version
3. Communication proceeds using negotiated version

See **[WEBSOCKET_PROTOCOL.md](./WEBSOCKET_PROTOCOL.md#versioning-strategy)** for complete versioning details.

## Performance Characteristics

### Message Size
- Maximum message size: 1 MB
- Typical chat message: 1-10 KB
- Typical tool response: 500 bytes - 50 KB

### Latency
- Local connection: <5ms
- Chat message (no tools): 200-1000ms (Claude API)
- Chat message (with tools): 500-3000ms (depends on tool count)
- Tool execution: 50-500ms (depends on operation)

### Throughput
- Heartbeat: Every 30 seconds
- Recommended rate limits:
  - Chat: 10/minute
  - Tools: 30/minute
  - Queries: 60/minute

## Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Connection refused | Server not running | Start bridge server |
| Protocol version mismatch | Version incompatibility | Update client or server |
| Message timeout | No response | Check server logs |
| MCP disconnected | Reaper not running | Start Reaper DAW |

See **[QUICK_REFERENCE.md](./QUICK_REFERENCE.md#debugging-tips)** for debugging tips.

## Roadmap

### Version 1.1.0 (Planned)

- [ ] Authentication system
- [ ] Message compression
- [ ] Enhanced batch operations
- [ ] Tool execution streaming
- [ ] Performance metrics

### Version 1.2.0 (Planned)

- [ ] Binary message support
- [ ] File transfer
- [ ] Audio streaming
- [ ] Multi-room support

### Version 2.0.0 (Future)

- [ ] Breaking protocol improvements
- [ ] Multiplexed streams
- [ ] GraphQL-style queries
- [ ] Subscription model

## Contributing

### Adding New Message Types

1. Define types in **websocket-protocol.d.ts**
2. Document in **WEBSOCKET_PROTOCOL.md**
3. Add examples to **MESSAGE_FLOWS.md**
4. Update **QUICK_REFERENCE.md**
5. Implement server handler
6. Add tests

### Updating Existing Messages

1. Determine if change is breaking (MAJOR) or compatible (MINOR)
2. Update type definitions
3. Update documentation
4. Add migration notes if breaking
5. Update version number

## Support & Resources

### Documentation
- [Complete Protocol Specification](./WEBSOCKET_PROTOCOL.md)
- [TypeScript Types](../types/websocket-protocol.d.ts)
- [Migration Guide](./MIGRATION_GUIDE.md)
- [Message Flow Examples](./MESSAGE_FLOWS.md)
- [Quick Reference](./QUICK_REFERENCE.md)

### External Resources
- [WebSocket Protocol RFC 6455](https://tools.ietf.org/html/rfc6455)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Anthropic Claude API](https://docs.anthropic.com/claude/reference/messages_post)

### Getting Help
- Review documentation in this directory
- Check **QUICK_REFERENCE.md** for common issues
- See **MESSAGE_FLOWS.md** for implementation patterns
- Create GitHub issue for bugs or questions

## License

MIT License - See project root for details

---

## Changelog

### Version 1.0.0 (2025-11-22)

**Initial Release**

- Complete protocol specification
- Connection lifecycle management
- Chat message handling with Claude integration
- MCP tool discovery and execution
- Conversation history management
- State synchronization
- Batch request support
- Comprehensive error handling
- TypeScript type definitions
- Full documentation suite

**Features:**
- Request-response pattern
- Server push events
- Heartbeat mechanism
- Reconnection support
- Protocol versioning
- Production-ready error handling

**Documentation:**
- WEBSOCKET_PROTOCOL.md - Complete specification
- websocket-protocol.d.ts - TypeScript types
- MIGRATION_GUIDE.md - Migration instructions
- MESSAGE_FLOWS.md - Flow examples
- QUICK_REFERENCE.md - Quick reference
- README.md - Overview (this file)

---

**For questions or contributions, please refer to the project repository.**

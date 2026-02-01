# Bridge Integration Documentation

## Overview

The LLM DAW now supports two modes of operation:

1. **Web-only Mode**: Uses Tone.js synthesizers in the browser for quick prototyping and experimentation
2. **Reaper Mode**: Connects to a professional Reaper DAW instance via the bridge server for full plugin support and production-quality audio

## Architecture

```
┌─────────────────┐
│   React UI      │
│   (Browser)     │
└────────┬────────┘
         │
         ├─────────────────┐
         │                 │
         ▼                 ▼
┌─────────────────┐  ┌─────────────────┐
│   Tone.js       │  │  Bridge Client  │
│ (Web-only Mode) │  │  (WebSocket)    │
└─────────────────┘  └────────┬────────┘
                              │
                              ▼
                     ┌─────────────────┐
                     │  Bridge Server  │
                     │  (Node.js)      │
                     └────────┬────────┘
                              │
                              ├─────────────────┐
                              │                 │
                              ▼                 ▼
                     ┌─────────────────┐  ┌─────────────────┐
                     │ Claude AI       │  │  Reaper MCP     │
                     │ (Anthropic API) │  │  Client         │
                     └─────────────────┘  └────────┬────────┘
                                                   │
                                                   ▼
                                          ┌─────────────────┐
                                          │   Reaper DAW    │
                                          └─────────────────┘
```

## Components

### 1. Bridge Client (`src/services/bridgeClient.ts`)

WebSocket client that manages connection to the bridge server.

**Key Features:**
- Automatic reconnection with exponential backoff
- Request/response pattern with timeout handling
- Heartbeat mechanism to keep connection alive
- Connection state management
- Error handling and recovery

**API:**
```typescript
// Connection management
await bridgeClient.connect()
bridgeClient.disconnect()

// Send requests
const response = await bridgeClient.sendRequest('chat_message', { text: 'Create a track' })

// Send fire-and-forget messages
bridgeClient.send('ping')

// Register message handlers
bridgeClient.on('notification', (message) => {
  console.log('Received notification:', message)
})

// High-level API
await bridgeClient.sendChatMessage('Create a lofi beat')
const tools = await bridgeClient.getTools()
await bridgeClient.executeTool('reaper_create_track', { name: 'Bass' })
```

### 2. Bridge Store (`src/store/bridgeStore.ts`)

Zustand store managing bridge connection state and mode.

**State:**
- `mode`: 'web-only' | 'reaper'
- `connected`: boolean
- `connecting`: boolean
- `error`: string | null
- `clientId`: string | null
- `serverInfo`: Server status information

**Actions:**
- `setMode(mode)`: Switch between web-only and Reaper mode
- `connect()`: Connect to bridge server
- `disconnect()`: Disconnect from bridge server
- `checkConnection()`: Health check ping

### 3. Bridge DAW Store (`src/store/bridgeDAWStore.ts`)

Unified API that routes DAW operations through bridge or local depending on mode.

**Features:**
- Transparent routing of operations
- Graceful fallback to local mode if bridge fails
- Automatic tool name mapping (e.g., `createTrack` → `reaper_create_track`)
- Promise-based async API

**Usage:**
```typescript
import { useBridgeDAW } from './store/bridgeDAWStore'

const actions = useBridgeDAW(state => state.actions)

// These calls work in both modes
await actions.createTrack('Piano', 'sampler')
await actions.setVolume(trackId, -6)
await actions.play()
```

### 4. Bridge LLM Controller (`src/llm/BridgeLLMController.ts`)

Routes LLM messages through bridge or local API based on mode.

**Features:**
- Mode-aware message routing
- Automatic fallback to local processing
- Unified interface regardless of backend

### 5. UI Components

#### ConnectionStatus (`src/components/ConnectionStatus.tsx`)
Displays connection status indicator and server information.

#### ModeToggle (`src/components/ModeToggle.tsx`)
Toggle between Web-only and Reaper modes with visual feedback.

#### ReaperProjectInfo (`src/components/ReaperProjectInfo.tsx`)
Shows current Reaper project information when connected.

## Usage

### Setup

1. **Start the Bridge Server** (for Reaper mode):
   ```bash
   cd bridge
   npm install
   npm start
   ```

2. **Start the React App**:
   ```bash
   npm run dev
   ```

3. **Configure Settings**:
   - Open Settings in the UI
   - Choose mode (Web-only or Reaper)
   - If Reaper mode: set Bridge Server URL (default: `ws://localhost:3002`)
   - Set Anthropic API Key

### Switching Modes

**Web-only Mode:**
- Uses browser-based Tone.js synthesizers
- No external dependencies
- Perfect for quick prototyping
- Limited to built-in instruments

**Reaper Mode:**
- Requires bridge server running
- Connects to Reaper via MCP
- Full plugin support
- Professional audio quality
- Persistent projects

### Error Handling

The integration includes comprehensive error handling:

1. **Connection Failures**: Automatic reconnection with exponential backoff
2. **Request Timeouts**: 30-second timeout with clear error messages
3. **Bridge Unavailable**: Graceful fallback to web-only mode
4. **Network Issues**: Connection state updates and user notifications

### State Persistence

Settings are saved to localStorage:
- `daw_mode`: Current mode (web-only or reaper)
- `bridge_url`: Bridge server WebSocket URL
- `anthropic_api_key`: API key for Claude

## Development

### Adding New Bridge Operations

1. **Add tool definition in bridge server** (`bridge/src/mcpClient.js`)
2. **Add action to bridgeDAWStore** (`src/store/bridgeDAWStore.ts`)
3. **Map tool name** in `executeViaBridge` calls

Example:
```typescript
setTranspose: async (trackId: string, semitones: number) => {
  const dawActions = useDAW.getState().actions
  const bridgeClient = useBridge.getState().bridgeClient

  return executeAction(
    'setTranspose',
    () => dawActions.setTranspose(trackId, semitones),
    async () => {
      await executeViaBridge(bridgeClient!, 'reaper_transpose_track', {
        trackId,
        semitones
      })
    }
  )
}
```

### Testing

**Manual Testing:**
1. Test web-only mode functionality
2. Test Reaper mode with bridge server running
3. Test mode switching
4. Test reconnection after bridge restart
5. Test error scenarios (bridge unavailable, network issues)

**Integration Points:**
- WebSocket connection establishment
- Message routing (request/response)
- Tool execution
- LLM message handling
- State synchronization

## Troubleshooting

### Connection Issues

**Problem**: Cannot connect to bridge server

**Solutions:**
1. Verify bridge server is running: `cd bridge && npm start`
2. Check WebSocket URL in settings (default: `ws://localhost:3002`)
3. Verify no firewall blocking port 3002
4. Check browser console for error messages

**Problem**: Connection drops frequently

**Solutions:**
1. Check network stability
2. Verify bridge server logs for errors
3. Increase heartbeat interval if needed

### Mode Switching Issues

**Problem**: Switching to Reaper mode fails

**Solutions:**
1. Ensure bridge server is running before switching
2. Check connection status indicator
3. Try manual reconnect button
4. Verify bridge URL is correct

### Tool Execution Errors

**Problem**: Bridge tool calls fail

**Solutions:**
1. Verify Reaper is running and MCP server is connected
2. Check bridge server logs for MCP connection status
3. Ensure tool names match between bridge and UI
4. Verify tool arguments are correct format

## API Reference

### Bridge Client Messages

#### Request Types
- `chat_message`: Send chat to Claude via bridge
- `get_tools`: Fetch available MCP tools
- `execute_tool`: Execute a specific tool
- `get_history`: Get conversation history
- `clear_history`: Clear conversation history
- `ping`: Health check

#### Response Format
```typescript
{
  type: string           // Response type (e.g., 'chat_message_response')
  id: string            // Request ID
  success: boolean      // Success status
  data?: any           // Response data
  error?: string       // Error message if failed
  timestamp: number    // Response timestamp
}
```

### Bridge Store API

```typescript
// Get current state
const { mode, connected, error } = useBridge.getState()

// Actions
const { setMode, connect, disconnect } = useBridge.getState().actions

// Set mode
await setMode('reaper')

// Connect
await connect()

// Disconnect
disconnect()
```

### Bridge DAW Store API

All actions from the standard DAW store, but with async/await:

```typescript
const actions = useBridgeDAW.getState().actions

await actions.createTrack('Piano', 'sampler')
await actions.setVolume(trackId, -6)
await actions.play()
```

## Security Considerations

1. **API Keys**: Stored in localStorage (consider more secure storage for production)
2. **WebSocket**: Uses unencrypted ws:// (use wss:// for production)
3. **CORS**: Bridge server allows all origins in development (restrict in production)
4. **Input Validation**: All tool inputs should be validated on bridge server

## Performance

- **WebSocket**: Low latency (~10-50ms local network)
- **Reconnection**: Exponential backoff (2s, 3s, 4.5s, 6.75s, 10.125s)
- **Heartbeat**: 30-second interval
- **Request Timeout**: 30 seconds
- **Connection Timeout**: 10 seconds

## Future Enhancements

1. **SSL/TLS**: Add wss:// support for secure connections
2. **Authentication**: Add token-based auth for bridge server
3. **State Sync**: Real-time sync of Reaper project state
4. **Multi-client**: Support multiple UIs connected to same bridge
5. **Offline Mode**: Queue operations when bridge unavailable
6. **Binary Protocol**: Use binary WebSocket for audio data
7. **Compression**: Compress large messages
8. **Metrics**: Add performance monitoring and analytics

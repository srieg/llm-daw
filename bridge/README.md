# LLM DAW Bridge Server

Node.js bridge server that connects the web UI to Reaper DAW via Model Context Protocol (MCP), enabling Claude AI to control professional music production.

## Architecture

```
Web UI (React)
    ↕ WebSocket
Bridge Server (Node.js)
    ↕ stdio (MCP Protocol)
total-reaper-mcp (Python)
    ↕ File-based bridge
Reaper DAW
```

## Features

- **WebSocket Server**: Real-time bidirectional communication with web UI
- **MCP Client**: Connects to `total-reaper-mcp` for Reaper control (756 tools)
- **Claude Integration**: Natural language to Reaper commands via Claude Sonnet 4.5
- **HTTP API**: REST endpoints for health checks and tool discovery
- **Tool Execution**: Automatic tool calling loop with error handling

## Prerequisites

1. **Node.js 18+** and npm
2. **Python 3.8+** (for total-reaper-mcp)
3. **Reaper DAW 6.83+** ([Download free trial](https://www.reaper.fm/download.php))
4. **Anthropic API Key** ([Get one here](https://console.anthropic.com/))

## Installation

### 1. Install Reaper

```bash
# Download and install Reaper from https://www.reaper.fm/download.php
# 60-day free trial, $60 for personal license
```

### 2. Install total-reaper-mcp

```bash
# Clone the MCP server
cd ~/Projects  # or your preferred location
git clone https://github.com/shiehn/total-reaper-mcp.git
cd total-reaper-mcp

# Install Python dependencies
pip install -r requirements.txt

# Note the absolute path to this directory
pwd
# Example: /Users/username/Projects/total-reaper-mcp
```

### 3. Setup Bridge Server

```bash
cd bridge/

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env and configure:
nano .env
```

Required environment variables in `.env`:

```env
# Your Anthropic API key
ANTHROPIC_API_KEY=sk-ant-api03-...

# Absolute path to total-reaper-mcp directory
REAPER_MCP_PATH=/Users/username/Projects/total-reaper-mcp

# Server ports (optional, defaults shown)
PORT=3001
WS_PORT=3002

# Environment
NODE_ENV=development
```

## Usage

### Start the Bridge Server

```bash
cd bridge/
npm start
```

You should see:

```
=== LLM DAW Bridge Server ===
Environment: development

1. Initializing Reaper MCP Client...
Connecting to Reaper MCP server...
✓ Connected to Reaper MCP server
✓ Loaded 53 tools

2. Initializing Claude AI Controller...
✓ Claude controller ready

3. Starting WebSocket Server...
WebSocket server listening on port 3002

4. Starting HTTP API Server...
✓ HTTP API listening on port 3001

=== Server Ready ===
WebSocket: ws://localhost:3002
HTTP API: http://localhost:3001
Reaper Tools: 53 available
```

### Test the Server

```bash
# Check health
curl http://localhost:3001/health

# List available tools
curl http://localhost:3001/api/tools

# Send a chat message (REST API)
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Create a new Reaper project at 120 BPM"}'
```

### Connect Web UI

The web UI will connect to `ws://localhost:3002` via WebSocket.

#### WebSocket Message Format

**Client → Server:**

```json
{
  "type": "chat_message",
  "id": "unique_id",
  "data": {
    "text": "Create a lofi beat with drums and piano"
  }
}
```

**Server → Client:**

```json
{
  "type": "chat_message_response",
  "id": "unique_id",
  "success": true,
  "data": {
    "text": "I've created a lofi beat...",
    "usage": { "input_tokens": 120, "output_tokens": 350 },
    "model": "claude-sonnet-4-5-20250929"
  },
  "timestamp": 1700000000000
}
```

#### Available Message Types

| Type | Description | Data |
|------|-------------|------|
| `chat_message` | Send message to Claude | `{ text: string }` |
| `get_tools` | Get available Reaper tools | `{}` |
| `execute_tool` | Execute tool directly | `{ toolName: string, args: object }` |
| `get_history` | Get conversation history | `{}` |
| `clear_history` | Clear conversation | `{}` |
| `ping` | Health check | `{}` |

## Development

### Development Mode (Auto-reload)

```bash
npm run dev
```

### Project Structure

```
bridge/
├── src/
│   ├── server.js           # Main orchestrator
│   ├── mcpClient.js        # Reaper MCP client
│   ├── claudeController.js # Claude API integration
│   └── websocketServer.js  # WebSocket server
├── package.json
├── .env.example
└── README.md
```

### Tool Profiles

total-reaper-mcp supports different tool profiles to fit LLM token limits:

- **`dsl-production`** (default): 53 tools with natural language DSL
- **`dsl`**: 15 natural language tools only
- **`groq-essential`**: 146 traditional ReaScript tools
- **`full`**: 600+ tools (all capabilities)

Change profile in `.env`:

```env
MCP_TOOL_PROFILE=full  # for maximum capabilities
```

## Troubleshooting

### "Failed to connect to Reaper MCP server"

- Ensure `REAPER_MCP_PATH` points to correct directory
- Verify Python 3.8+ is installed: `python --version`
- Check total-reaper-mcp dependencies: `pip install -r requirements.txt`
- Ensure Reaper is running

### "ANTHROPIC_API_KEY not set"

- Create `.env` file in `bridge/` directory
- Add your API key: `ANTHROPIC_API_KEY=sk-ant-api03-...`
- Restart the server

### "WebSocket connection failed"

- Check bridge server is running: `curl http://localhost:3001/health`
- Verify WebSocket port (3002) is not in use
- Check browser console for detailed error messages

### Tools Not Working

- Ensure Reaper is running
- Check Reaper's Scripts folder has MCP bridge Lua script
- Verify file permissions in `~/Library/Application Support/REAPER/Scripts/mcp_bridge_data/` (macOS)

## API Reference

### HTTP Endpoints

#### `GET /health`

Server health check.

**Response:**
```json
{
  "status": "ok",
  "server": "llm-daw-bridge",
  "version": "1.0.0",
  "uptime": 123.45,
  "mcp": {
    "connected": true,
    "tools": 53
  },
  "websocket": {
    "port": 3002,
    "clients": 1
  }
}
```

#### `GET /api/tools`

Get list of available Reaper tools.

**Response:**
```json
{
  "tools": [
    {
      "name": "create_new_track",
      "description": "Create a new track in Reaper",
      "inputSchema": { ... }
    }
  ],
  "count": 53
}
```

#### `POST /api/chat`

Send chat message (alternative to WebSocket).

**Request:**
```json
{
  "message": "Create a techno beat at 140 BPM"
}
```

**Response:**
```json
{
  "success": true,
  "response": "I've created a techno beat...",
  "usage": { "input_tokens": 120, "output_tokens": 350 },
  "model": "claude-sonnet-4-5-20250929"
}
```

## Next Steps

1. **Update Web UI** to connect to WebSocket server
2. **Test workflows** (create tracks, MIDI, effects, mixing)
3. **Add VST integration** (scan and load plugins)
4. **Implement feedback** (waveforms, track list from Reaper)
5. **Compare output** with web-only version

## License

MIT

## Links

- [total-reaper-mcp](https://github.com/shiehn/total-reaper-mcp) - Reaper MCP Server
- [Reaper](https://www.reaper.fm/) - Digital Audio Workstation
- [Anthropic Claude](https://www.anthropic.com/) - AI Assistant
- [Model Context Protocol](https://modelcontextprotocol.io/) - MCP Specification

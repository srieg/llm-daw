# Bridge Integration Quick Start Guide

## What is Bridge Mode?

The LLM DAW supports two operational modes:

1. **Web-only Mode** (Default): Uses Tone.js synthesizers in your browser
2. **Reaper Mode**: Connects to professional Reaper DAW via a bridge server

## Quick Start

### 1. Start in Web-only Mode (No Setup Required)

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open your browser to `http://localhost:5173` and start creating music with browser-based synthesizers.

### 2. Upgrade to Reaper Mode (Professional Audio)

#### Prerequisites
- [Reaper DAW](https://www.reaper.fm/) installed and running
- Node.js 18+ installed
- MCP Server for Reaper configured (see bridge README)

#### Start Bridge Server

```bash
# In a new terminal
cd bridge
npm install
npm start
```

The bridge server will:
- Start WebSocket server on port 3002
- Connect to Reaper via MCP
- Connect to Claude AI API
- Display available tools and connection status

#### Configure UI for Reaper Mode

1. Open Settings in the UI (⚙️ button)
2. Toggle to **Reaper Mode**
3. Verify Bridge Server URL: `ws://localhost:3002`
4. Click "Save Settings"

The UI will automatically attempt to connect to the bridge server.

## Feature Comparison

| Feature | Web-only Mode | Reaper Mode |
|---------|--------------|-------------|
| Setup Required | None | Bridge server + Reaper |
| Instruments | Tone.js synths | Full Reaper plugin library |
| Audio Quality | Good | Professional |
| MIDI Support | Yes | Yes |
| VST Plugins | No | Yes |
| Audio Recording | No | Yes |
| Project Persistence | Browser only | Reaper project files |
| Export Options | Web Audio API | Full Reaper export |

## Switching Between Modes

You can switch modes at any time through the Settings panel:

1. Open Settings (⚙️)
2. Select desired mode (Web Only or Reaper)
3. Save Settings

**Note**: When switching from Reaper to Web-only mode, any tracks created in Reaper will not be visible in the web UI.

## Troubleshooting

### "Connection Error" in Reaper Mode

**Check these things:**
1. Is the bridge server running? (`cd bridge && npm start`)
2. Is Reaper open?
3. Is the WebSocket URL correct? (default: `ws://localhost:3002`)
4. Check browser console for detailed error messages

### Bridge Server Won't Start

**Common issues:**
1. Port 3002 already in use - change `WS_PORT` in `.env`
2. Missing API key - set `ANTHROPIC_API_KEY` in `.env`
3. Reaper MCP path not set - set `REAPER_MCP_PATH` in `.env`

### Can't Switch to Reaper Mode

**Make sure:**
1. Bridge server is running before switching modes
2. No firewall blocking port 3002
3. WebSocket URL format is correct (`ws://` not `http://`)

## Configuration Files

### Bridge Server `.env`
```bash
ANTHROPIC_API_KEY=sk-ant-your-key-here
REAPER_MCP_PATH=/path/to/total-reaper-mcp
PORT=3001          # HTTP API port
WS_PORT=3002       # WebSocket port
NODE_ENV=development
```

### UI Settings (Stored in Browser)
- `daw_mode`: Current mode (web-only or reaper)
- `bridge_url`: WebSocket URL for bridge server
- `anthropic_api_key`: Claude API key

## Next Steps

- [Full Bridge Integration Documentation](./BRIDGE_INTEGRATION.md)
- [Bridge Server Architecture](../bridge/README.md)
- [API Reference](./BRIDGE_INTEGRATION.md#api-reference)

## Getting Help

Check the browser console and bridge server logs for detailed error messages. Most connection issues are due to:
1. Bridge server not running
2. Incorrect WebSocket URL
3. Firewall blocking connections
4. Reaper not running or MCP not connected

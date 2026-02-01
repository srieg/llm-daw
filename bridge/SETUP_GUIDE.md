# Quick Setup Guide - Reaper Bridge POC

This guide will get you from zero to testing the Reaper integration in **~15 minutes**.

## Part 1: Prerequisites (5 minutes)

### 1. Install Reaper

```bash
# Download from: https://www.reaper.fm/download.php
# Install the app (60-day free trial, no payment required)
# Launch Reaper once to create config directories
```

### 2. Check Python

```bash
python --version
# Should be 3.8 or higher
# If not installed: brew install python (macOS) or download from python.org
```

### 3. Get API Key

1. Go to https://console.anthropic.com/
2. Create account / sign in
3. Go to "API Keys"
4. Create new key (starts with `sk-ant-api03-...`)
5. Copy it (you'll need it in step 4)

## Part 2: Install total-reaper-mcp (3 minutes)

```bash
# Navigate to a projects directory
cd ~/Projects  # or wherever you keep code

# Clone the MCP server
git clone https://github.com/shiehn/total-reaper-mcp.git
cd total-reaper-mcp

# Install dependencies
pip install -r requirements.txt

# Test it works
python -m server.app --help

# Copy the absolute path (you'll need it next)
pwd
# Example output: /Users/yourname/Projects/total-reaper-mcp
```

## Part 3: Configure Bridge Server (2 minutes)

```bash
# Navigate to the bridge directory
cd /Users/samriegel/PAI/llm-daw/bridge

# Install Node.js dependencies
npm install

# Create environment file
cp .env.example .env

# Edit the .env file
nano .env  # or use your preferred editor
```

**Fill in these values:**

```env
# Paste your Anthropic API key
ANTHROPIC_API_KEY=sk-ant-api03-YOUR_KEY_HERE

# Paste the path from Part 2 (output of pwd command)
REAPER_MCP_PATH=/Users/yourname/Projects/total-reaper-mcp

# Ports (default values are fine)
PORT=3001
WS_PORT=3002

# Environment
NODE_ENV=development
```

Save and close (Ctrl+X, then Y, then Enter in nano).

## Part 4: First Test (5 minutes)

### 4.1 Start Reaper

```bash
# Launch Reaper application
open /Applications/REAPER.app  # macOS
# or start from Applications folder / Start menu
```

### 4.2 Start Bridge Server

```bash
# In bridge/ directory
npm start
```

**Expected output:**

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

### 4.3 Test with curl

**In a new terminal:**

```bash
# Test 1: Health check
curl http://localhost:3001/health

# Expected: {"status":"ok","server":"llm-daw-bridge",...}

# Test 2: List tools
curl http://localhost:3001/api/tools | jq '.tools[] | .name' | head -10

# Expected: List of tool names

# Test 3: Send a message to Claude
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, can you help me create music in Reaper?"}'

# Expected: Claude's response about what it can do
```

## Part 5: Real Test - Create Music

```bash
# Test: Create a simple beat
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Create a new Reaper project at 120 BPM with a simple 4-on-the-floor kick drum pattern"
  }'
```

**What should happen:**

1. Claude receives your message
2. Claude calls Reaper tools (create project, set tempo, add track, add MIDI)
3. Commands execute in Reaper
4. Claude responds with what it did

**Check Reaper:**
- You should see a new track created
- MIDI region with notes
- Press spacebar in Reaper to play

## Troubleshooting

### "Failed to connect to Reaper MCP server"

**Check Python path:**
```bash
which python
# Should show: /usr/local/bin/python or similar
```

**Check REAPER_MCP_PATH:**
```bash
ls $REAPER_MCP_PATH/server/app.py
# Should show: /path/to/total-reaper-mcp/server/app.py
```

**Try manual start:**
```bash
cd /path/to/total-reaper-mcp
python -m server.app
# Should NOT exit immediately (runs server)
# Ctrl+C to stop
```

### "Error: spawn python ENOENT"

Python not in PATH. Update `.env`:

```env
# Add full path to python
PYTHON_PATH=/usr/local/bin/python3
```

And update `mcpClient.js` line 23:
```javascript
command: process.env.PYTHON_PATH || 'python',
```

### "Connection refused" on localhost:3001

Bridge server not running. Check:

```bash
lsof -i :3001
# Should show node process

# If empty, start server:
npm start
```

### Tools execute but nothing happens in Reaper

1. Ensure Reaper is running
2. Check Reaper's Scripts folder exists:
   ```bash
   ls ~/Library/Application\ Support/REAPER/Scripts/
   ```
3. total-reaper-mcp creates a file bridge - check for errors in Reaper's ReaScript console (View → Show ReaScript Console)

## Success Criteria

After setup, you should be able to:

✅ Bridge server starts without errors
✅ Health endpoint returns `"status": "ok"`
✅ Tools list returns 53 tools
✅ Chat endpoint responds with Claude's text
✅ Commands create tracks/MIDI in Reaper

## Next Steps

Once POC is working:

1. **Test complex workflow:** Create full lofi beat with drums, bass, melody
2. **Test VST loading:** Load synths and effects
3. **Compare quality:** Export from Reaper vs. web-only version
4. **Update web UI:** Connect React app to WebSocket
5. **Document findings:** POC results and decision

## Quick Commands Reference

```bash
# Start bridge server
cd bridge && npm start

# Health check
curl http://localhost:3001/health

# Simple test
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Create a new project"}'

# Stop server
Ctrl+C
```

## Getting Help

If stuck:
1. Check bridge server logs (terminal output)
2. Check Reaper ReaScript console (View → Show ReaScript Console)
3. Test total-reaper-mcp independently: `cd total-reaper-mcp && python -m server.app`
4. Verify all paths are absolute (no `~` or relative paths)

## Time Investment

- ✅ **Setup:** 15 minutes
- ✅ **Testing:** 10 minutes
- ✅ **Complex workflow:** 30 minutes
- **Total POC validation:** ~1 hour

Good luck! 🎵

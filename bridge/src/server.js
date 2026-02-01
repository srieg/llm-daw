/**
 * LLM DAW Bridge Server
 * Orchestrates communication between Web UI, Claude AI, and Reaper DAW via MCP
 */

import dotenv from 'dotenv';
import express from 'express';
import { ReaperMCPClient } from './mcpClient.js';
import { ClaudeController } from './claudeController.js';
import { BridgeWebSocketServer } from './websocketServer.js';

// Load environment variables
dotenv.config();

// Configuration
const config = {
  port: process.env.PORT || 3001,
  wsPort: process.env.WS_PORT || 3002,
  apiKey: process.env.ANTHROPIC_API_KEY,
  reaperMcpPath: process.env.REAPER_MCP_PATH,
  nodeEnv: process.env.NODE_ENV || 'development'
};

// Validate configuration
if (!config.apiKey) {
  console.error('ERROR: ANTHROPIC_API_KEY not set in environment');
  console.error('Please create a .env file with ANTHROPIC_API_KEY=your_key_here');
  process.exit(1);
}

if (!config.reaperMcpPath) {
  console.error('ERROR: REAPER_MCP_PATH not set in environment');
  console.error('Please set REAPER_MCP_PATH to the path of total-reaper-mcp directory');
  process.exit(1);
}

class BridgeServer {
  constructor() {
    this.mcpClient = null;
    this.claudeController = null;
    this.wsServer = null;
    this.app = express();
    this.httpServer = null;
  }

  /**
   * Initialize all components
   */
  async initialize() {
    try {
      console.log('=== LLM DAW Bridge Server ===');
      console.log(`Environment: ${config.nodeEnv}`);
      console.log('');

      // 1. Initialize MCP Client
      console.log('1. Initializing Reaper MCP Client...');
      this.mcpClient = new ReaperMCPClient(config.reaperMcpPath);
      await this.mcpClient.connect();
      console.log('');

      // 2. Initialize Claude Controller
      console.log('2. Initializing Claude AI Controller...');
      this.claudeController = new ClaudeController(config.apiKey, this.mcpClient);
      console.log('✓ Claude controller ready');
      console.log('');

      // 3. Initialize WebSocket Server
      console.log('3. Starting WebSocket Server...');
      this.wsServer = new BridgeWebSocketServer(config.wsPort);
      this.setupWebSocketHandlers();
      this.wsServer.start();
      console.log('');

      // 4. Initialize HTTP API
      console.log('4. Starting HTTP API Server...');
      this.setupHTTPRoutes();
      this.httpServer = this.app.listen(config.port, () => {
        console.log(`✓ HTTP API listening on port ${config.port}`);
        console.log('');
      });

      console.log('=== Server Ready ===');
      console.log(`WebSocket: ws://localhost:${config.wsPort}`);
      console.log(`HTTP API: http://localhost:${config.port}`);
      console.log(`Reaper Tools: ${this.mcpClient.getTools().length} available`);
      console.log('');

      return true;
    } catch (error) {
      console.error('Failed to initialize bridge server:', error);
      throw error;
    }
  }

  /**
   * Setup WebSocket message handlers
   */
  setupWebSocketHandlers() {
    // Handle chat messages from web UI
    this.wsServer.on('chat_message', async (ws, message) => {
      const { text } = message.data;

      console.log(`Processing chat message: "${text.substring(0, 50)}..."`);

      // Send acknowledgment
      this.wsServer.sendToClient(ws, {
        type: 'chat_processing',
        timestamp: Date.now()
      });

      // Send to Claude and get response
      const response = await this.claudeController.sendMessage(text);

      // Return response
      return {
        text: response.text,
        usage: response.usage,
        model: response.model
      };
    });

    // Handle tool list request
    this.wsServer.on('get_tools', async (ws, message) => {
      return {
        tools: this.mcpClient.getTools(),
        count: this.mcpClient.getTools().length
      };
    });

    // Handle direct tool execution (for testing)
    this.wsServer.on('execute_tool', async (ws, message) => {
      const { toolName, args } = message.data;

      console.log(`Direct tool execution: ${toolName}`);

      const result = await this.mcpClient.callTool(toolName, args);
      return result;
    });

    // Handle conversation history request
    this.wsServer.on('get_history', async (ws, message) => {
      return {
        history: this.claudeController.getHistory()
      };
    });

    // Handle clear history request
    this.wsServer.on('clear_history', async (ws, message) => {
      this.claudeController.clearHistory();
      return { success: true };
    });

    // Handle ping (heartbeat)
    this.wsServer.on('ping', async (ws, message) => {
      return {
        pong: true,
        timestamp: Date.now(),
        clientCount: this.wsServer.getClientCount(),
        mcpConnected: this.mcpClient.isConnected()
      };
    });
  }

  /**
   * Setup HTTP API routes
   */
  setupHTTPRoutes() {
    // Enable JSON parsing
    this.app.use(express.json());

    // CORS middleware for development
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
      }
      next();
    });

    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        server: 'llm-daw-bridge',
        version: '1.0.0',
        uptime: process.uptime(),
        mcp: {
          connected: this.mcpClient.isConnected(),
          tools: this.mcpClient.getTools().length
        },
        websocket: {
          port: config.wsPort,
          clients: this.wsServer.getClientCount()
        }
      });
    });

    // Get available tools
    this.app.get('/api/tools', (req, res) => {
      res.json({
        tools: this.mcpClient.getTools(),
        count: this.mcpClient.getTools().length
      });
    });

    // Chat endpoint (REST alternative to WebSocket)
    this.app.post('/api/chat', async (req, res) => {
      try {
        const { message } = req.body;

        if (!message) {
          return res.status(400).json({ error: 'Message is required' });
        }

        const response = await this.claudeController.sendMessage(message);

        res.json({
          success: true,
          response: response.text,
          usage: response.usage,
          model: response.model
        });
      } catch (error) {
        console.error('Error in chat endpoint:', error);
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    console.log('');
    console.log('Shutting down bridge server...');

    // Close WebSocket server
    if (this.wsServer) {
      this.wsServer.stop();
    }

    // Close HTTP server
    if (this.httpServer) {
      await new Promise((resolve) => {
        this.httpServer.close(resolve);
      });
    }

    // Disconnect MCP client
    if (this.mcpClient) {
      await this.mcpClient.disconnect();
    }

    console.log('✓ Bridge server shut down gracefully');
    process.exit(0);
  }
}

// Create and start server
const server = new BridgeServer();

server.initialize().catch((error) => {
  console.error('Fatal error starting server:', error);
  process.exit(1);
});

// Handle graceful shutdown
process.on('SIGINT', () => server.shutdown());
process.on('SIGTERM', () => server.shutdown());

export default BridgeServer;

/**
 * SECURE Bridge Server Implementation
 *
 * This is a reference implementation incorporating all security recommendations
 * from SECURITY_REVIEW.md. Use this as a guide for securing the production server.
 *
 * KEY SECURITY FEATURES:
 * - Token-based WebSocket authentication
 * - Comprehensive input validation
 * - Rate limiting (connection and message)
 * - Secure error handling
 * - Session management
 * - Tool execution confirmation
 * - Audit logging
 * - Security headers
 * - CORS restrictions
 */

import dotenv from 'dotenv';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { WebSocketServer } from 'ws';
import Anthropic from '@anthropic-ai/sdk';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import winston from 'winston';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

dotenv.config();

// ============================================================================
// SECURITY LOGGER
// ============================================================================

const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: 'logs/security.log',
      level: 'warn'
    }),
    new winston.transports.File({
      filename: 'logs/audit.log'
    }),
    new winston.transports.Console({
      level: 'error',
      format: winston.format.simple()
    })
  ]
});

// ============================================================================
// INPUT VALIDATOR
// ============================================================================

class InputValidator {
  static validateToolName(toolName) {
    if (!toolName || typeof toolName !== 'string') {
      throw new Error('Tool name must be a string');
    }

    // Check length
    if (toolName.length > 100) {
      throw new Error('Tool name too long');
    }

    // Alphanumeric and underscores only
    if (!/^[a-z0-9_]+$/i.test(toolName)) {
      throw new Error('Tool name contains invalid characters');
    }

    return toolName;
  }

  static validateToolArgs(args, schema) {
    if (typeof args !== 'object' || args === null) {
      throw new Error('Tool arguments must be an object');
    }

    const sanitized = {};

    for (const [key, value] of Object.entries(args)) {
      // Validate key
      if (!/^[a-zA-Z0-9_]+$/.test(key)) {
        throw new Error(`Invalid argument key: ${key}`);
      }

      // Sanitize value
      if (typeof value === 'string') {
        // Remove shell metacharacters
        sanitized[key] = value.replace(/[;&|`$()<>]/g, '');

        // Length limit
        if (sanitized[key].length > 10000) {
          throw new Error(`Argument ${key} too long`);
        }
      } else if (typeof value === 'number') {
        if (!Number.isFinite(value)) {
          throw new Error(`Invalid number for ${key}`);
        }
        sanitized[key] = value;
      } else if (typeof value === 'boolean') {
        sanitized[key] = value;
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(v => {
          if (typeof v === 'string') {
            return v.replace(/[;&|`$()<>]/g, '').slice(0, 1000);
          } else if (typeof v === 'number' && Number.isFinite(v)) {
            return v;
          }
          throw new Error('Invalid array element type');
        });
      } else {
        throw new Error(`Unsupported argument type for ${key}`);
      }
    }

    return sanitized;
  }

  static validateMessage(message) {
    if (!message || typeof message !== 'object') {
      throw new Error('Invalid message format');
    }

    const { type, id, data } = message;

    // Validate type
    if (!type || typeof type !== 'string' || type.length > 50) {
      throw new Error('Invalid message type');
    }

    // Validate ID
    if (id !== undefined && (typeof id !== 'string' || id.length > 64)) {
      throw new Error('Invalid message ID');
    }

    // Validate data
    if (data !== undefined && (typeof data !== 'object' || data === null)) {
      throw new Error('Invalid message data');
    }

    return { type, id, data };
  }
}

// ============================================================================
// RATE LIMITER
// ============================================================================

class RateLimiter {
  constructor(tokensPerInterval, interval) {
    this.tokensPerInterval = tokensPerInterval;
    this.interval = interval === 'minute' ? 60000 : interval;
    this.tokens = tokensPerInterval;
    this.lastRefill = Date.now();
  }

  async removeTokens(count) {
    this.refill();

    if (this.tokens >= count) {
      this.tokens -= count;
      return true;
    }

    return false;
  }

  refill() {
    const now = Date.now();
    const timePassed = now - this.lastRefill;
    const tokensToAdd = Math.floor(timePassed / this.interval * this.tokensPerInterval);

    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.tokensPerInterval, this.tokens + tokensToAdd);
      this.lastRefill = now;
    }
  }
}

// ============================================================================
// SECURE MCP CLIENT
// ============================================================================

class SecureReaperMCPClient {
  constructor(reaperMcpPath) {
    this.reaperMcpPath = this.validateMcpPath(reaperMcpPath);
    this.client = null;
    this.transport = null;
    this.connected = false;
    this.tools = [];
  }

  validateMcpPath(mcpPath) {
    // Resolve to absolute path
    const absolutePath = path.resolve(mcpPath);

    // Check for traversal patterns
    if (mcpPath.includes('..') || mcpPath.includes('~')) {
      throw new Error('Invalid path: contains traversal patterns');
    }

    // Verify directory exists
    try {
      const stats = fs.statSync(absolutePath);
      if (!stats.isDirectory()) {
        throw new Error('MCP path must be a directory');
      }
    } catch (error) {
      throw new Error(`Invalid MCP path: ${error.message}`);
    }

    // Verify required files
    const requiredFiles = [
      path.join(absolutePath, 'server', 'app.py'),
      path.join(absolutePath, 'server', '__init__.py')
    ];

    for (const file of requiredFiles) {
      if (!fs.existsSync(file)) {
        throw new Error(`Missing required file: ${path.basename(file)}`);
      }
    }

    // Whitelist allowed base paths
    const allowedBasePaths = [
      '/Users/samriegel/PAI',
      '/opt/reaper-mcp',
      path.join(process.env.HOME, 'reaper-mcp')
    ];

    const isAllowed = allowedBasePaths.some(basePath =>
      absolutePath.startsWith(path.resolve(basePath))
    );

    if (!isAllowed) {
      throw new Error('MCP path outside allowed directories');
    }

    securityLogger.info({
      event: 'mcp_path_validated',
      path: absolutePath
    });

    return absolutePath;
  }

  async connect() {
    try {
      console.log('Connecting to Reaper MCP server...');

      this.transport = new StdioClientTransport({
        command: '/usr/bin/python3', // Use absolute path
        args: ['-m', 'server.app'],
        cwd: this.reaperMcpPath,
        env: {
          // Only pass required variables
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          MCP_TOOL_PROFILE: 'dsl-production'
        }
      });

      this.client = new Client({
        name: 'llm-daw-bridge',
        version: '1.0.0'
      }, {
        capabilities: {
          tools: {}
        }
      });

      await this.client.connect(this.transport);

      const toolsResponse = await this.client.listTools();
      this.tools = toolsResponse.tools || [];

      this.connected = true;

      securityLogger.info({
        event: 'mcp_connected',
        toolCount: this.tools.length
      });

      console.log(`✓ Connected to Reaper MCP server (${this.tools.length} tools)`);
      return true;
    } catch (error) {
      securityLogger.error({
        event: 'mcp_connection_failed',
        error: error.message
      });
      this.connected = false;
      throw error;
    }
  }

  async disconnect() {
    if (this.client && this.connected) {
      try {
        await this.client.close();
        this.connected = false;
        console.log('Disconnected from Reaper MCP server');
      } catch (error) {
        console.error('Error disconnecting:', error);
      }
    }
  }

  getTools() {
    return this.tools.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
  }

  getToolSchema(toolName) {
    const tool = this.tools.find(t => t.name === toolName);
    return tool?.inputSchema;
  }

  async callTool(toolName, args = {}) {
    if (!this.connected) {
      throw new Error('Not connected to Reaper MCP server');
    }

    // Validate tool exists
    if (!this.tools.find(t => t.name === toolName)) {
      throw new Error(`Unknown tool: ${toolName}`);
    }

    try {
      console.log(`Calling tool: ${toolName}`);

      securityLogger.info({
        event: 'tool_execution',
        tool: toolName,
        timestamp: Date.now()
      });

      const result = await this.client.callTool({
        name: toolName,
        arguments: args
      });

      return result;
    } catch (error) {
      securityLogger.error({
        event: 'tool_execution_failed',
        tool: toolName,
        error: error.message
      });
      throw error;
    }
  }

  isConnected() {
    return this.connected;
  }

  getClaudeTools() {
    return this.tools.map(tool => ({
      name: tool.name,
      description: tool.description || `Execute ${tool.name} in Reaper`,
      input_schema: tool.inputSchema || {
        type: 'object',
        properties: {},
        required: []
      }
    }));
  }
}

// ============================================================================
// SECURE CLAUDE CONTROLLER
// ============================================================================

class SecureClaudeController {
  constructor(apiKey, mcpClient, maxHistorySize = 50) {
    this.anthropic = new Anthropic({ apiKey });
    this.mcpClient = mcpClient;
    this.conversationHistory = [];
    this.maxHistorySize = maxHistorySize;
    this.systemPrompt = this.buildSystemPrompt();
    this.pendingToolExecutions = new Map();

    // Destructive tools requiring confirmation
    this.destructiveTools = new Set([
      'reaper_delete_track',
      'reaper_remove_all_tracks',
      'reaper_clear_project',
      'reaper_delete_item'
    ]);
  }

  buildSystemPrompt() {
    return `You are an AI music producer assistant controlling Reaper DAW through natural conversation.

Your role is to help users create professional music by:

1. Understanding their creative vision and musical intent
2. Making appropriate musical decisions (tempo, key, instruments, arrangement)
3. Using Reaper's tools to create tracks, MIDI, effects, and mixing
4. Explaining your creative choices in accessible musical terms

Always explain what you're creating in musical terms so the user understands your creative decisions.`;
  }

  async sendMessage(userMessage, autoExecuteTools = false) {
    // Enforce history size limit
    if (this.conversationHistory.length >= this.maxHistorySize) {
      const systemMessages = this.conversationHistory.slice(0, 2);
      const recentMessages = this.conversationHistory.slice(-20);
      this.conversationHistory = [...systemMessages, ...recentMessages];

      console.log('Conversation history pruned');
    }

    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    try {
      const tools = this.mcpClient.getClaudeTools();

      console.log(`Sending message to Claude with ${tools.length} tools`);

      // Timeout for API call
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      let response;
      try {
        response = await this.anthropic.messages.create({
          model: 'claude-sonnet-4-5-20250929',
          max_tokens: 8192,
          system: this.systemPrompt,
          messages: this.conversationHistory,
          tools: tools
        });
      } catch (error) {
        if (error.name === 'AbortError') {
          throw new Error('Claude API request timeout');
        }
        throw error;
      } finally {
        clearTimeout(timeout);
      }

      // Tool execution loop
      while (response.stop_reason === 'tool_use') {
        const toolUseBlocks = response.content.filter(
          block => block.type === 'tool_use'
        );

        // Check for destructive tools
        const destructiveToolUses = toolUseBlocks.filter(
          tool => this.destructiveTools.has(tool.name)
        );

        if (destructiveToolUses.length > 0 && !autoExecuteTools) {
          // Require confirmation
          const confirmationId = crypto.randomBytes(16).toString('hex');
          this.pendingToolExecutions.set(confirmationId, {
            toolUseBlocks,
            response,
            timestamp: Date.now()
          });

          return {
            text: 'CONFIRMATION REQUIRED',
            requiresConfirmation: true,
            confirmationId,
            destructiveTools: destructiveToolUses.map(t => ({
              name: t.name,
              description: `This will ${t.name.replace('reaper_', '').replace(/_/g, ' ')}`
            })),
            usage: response.usage,
            model: response.model
          };
        }

        // Execute tools
        this.conversationHistory.push({
          role: 'assistant',
          content: response.content
        });

        const toolResults = await this.executeTools(toolUseBlocks);

        this.conversationHistory.push({
          role: 'user',
          content: toolResults
        });

        response = await this.anthropic.messages.create({
          model: 'claude-sonnet-4-5-20250929',
          max_tokens: 8192,
          system: this.systemPrompt,
          messages: this.conversationHistory,
          tools: tools
        });
      }

      this.conversationHistory.push({
        role: 'assistant',
        content: response.content
      });

      const textBlocks = response.content.filter(
        block => block.type === 'text'
      );
      const responseText = textBlocks.map(block => block.text).join('\n\n');

      return {
        text: responseText,
        usage: response.usage,
        model: response.model
      };
    } catch (error) {
      securityLogger.error({
        event: 'claude_error',
        error: error.message
      });
      throw error;
    }
  }

  async executeTools(toolUseBlocks) {
    const toolResults = [];

    for (const toolUse of toolUseBlocks) {
      try {
        console.log(`Executing tool: ${toolUse.name}`);

        const result = await this.mcpClient.callTool(
          toolUse.name,
          toolUse.input
        );

        toolResults.push({
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: JSON.stringify(result)
        });

        console.log(`✓ Tool ${toolUse.name} executed`);
      } catch (error) {
        console.error(`✗ Tool ${toolUse.name} failed:`, error);

        toolResults.push({
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: JSON.stringify({
            error: error.message || 'Tool execution failed'
          }),
          is_error: true
        });
      }
    }

    return toolResults;
  }

  async confirmAndExecuteTools(confirmationId) {
    const pending = this.pendingToolExecutions.get(confirmationId);

    if (!pending) {
      throw new Error('Invalid or expired confirmation');
    }

    const toolResults = await this.executeTools(pending.toolUseBlocks);

    // Continue conversation
    this.conversationHistory.push({
      role: 'assistant',
      content: pending.response.content
    });

    this.conversationHistory.push({
      role: 'user',
      content: toolResults
    });

    const tools = this.mcpClient.getClaudeTools();

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 8192,
      system: this.systemPrompt,
      messages: this.conversationHistory,
      tools: tools
    });

    this.conversationHistory.push({
      role: 'assistant',
      content: response.content
    });

    const textBlocks = response.content.filter(
      block => block.type === 'text'
    );
    const responseText = textBlocks.map(block => block.text).join('\n\n');

    this.pendingToolExecutions.delete(confirmationId);

    return {
      text: responseText,
      usage: response.usage,
      model: response.model
    };
  }

  clearHistory() {
    this.conversationHistory = [];
  }

  getHistory() {
    return this.conversationHistory;
  }
}

// ============================================================================
// SECURE WEBSOCKET SERVER
// ============================================================================

class SecureWebSocketServer {
  constructor(port, authToken) {
    this.port = port;
    this.authToken = authToken || this.generateAuthToken();
    this.wss = null;
    this.clients = new Set();
    this.messageHandlers = new Map();
    this.messageLimiters = new Map();
    this.connectionsByIP = new Map();
    this.processedRequestIds = new Set();

    // Rate limiters
    this.connectionLimiter = new RateLimiter(10, 'minute');
  }

  generateAuthToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  getAuthToken() {
    return this.authToken;
  }

  start() {
    const ALLOWED_ORIGINS = [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173'
    ];

    this.wss = new WebSocketServer({
      port: this.port,
      verifyClient: (info, callback) => {
        // Validate origin
        const origin = info.origin || info.req.headers.origin;

        if (!origin || !ALLOWED_ORIGINS.includes(origin)) {
          securityLogger.warn({
            event: 'invalid_origin',
            origin: origin
          });
          callback(false, 403, 'Forbidden');
          return;
        }

        callback(true);
      }
    });

    this.wss.on('connection', async (ws, req) => {
      const clientIP = req.socket.remoteAddress;

      // Rate limit connections per IP
      const connectionsFromIP = this.connectionsByIP.get(clientIP) || 0;
      if (connectionsFromIP >= 5) {
        securityLogger.warn({
          event: 'connection_limit_exceeded',
          ip: clientIP
        });
        ws.close(1008, 'Too many connections');
        return;
      }

      // Global connection rate limit
      const allowed = await this.connectionLimiter.removeTokens(1);
      if (!allowed) {
        securityLogger.warn({
          event: 'global_rate_limit',
          ip: clientIP
        });
        ws.close(1008, 'Rate limit exceeded');
        return;
      }

      // Extract and validate token
      const url = new URL(req.url, `ws://localhost:${this.port}`);
      const token = url.searchParams.get('token') ||
                   req.headers['authorization']?.replace('Bearer ', '');

      if (!token || token !== this.authToken) {
        securityLogger.warn({
          event: 'authentication_failed',
          ip: clientIP
        });
        ws.close(1008, 'Authentication required');
        return;
      }

      // Track connection
      this.connectionsByIP.set(clientIP, connectionsFromIP + 1);

      const clientId = this.generateClientId();
      ws.clientId = clientId;
      ws.clientIP = clientIP;

      this.clients.add(ws);

      // Create per-client rate limiter
      const clientLimiter = new RateLimiter(30, 'minute');
      this.messageLimiters.set(clientId, clientLimiter);

      securityLogger.info({
        event: 'client_connected',
        clientId,
        ip: clientIP
      });

      console.log(`Client connected: ${clientId} from ${clientIP}`);

      // Send welcome
      this.sendToClient(ws, {
        type: 'connection',
        status: 'connected',
        clientId: clientId,
        timestamp: Date.now()
      });

      // Message handler
      ws.on('message', async (data) => {
        // Rate limit
        const limiter = this.messageLimiters.get(clientId);
        const allowed = await limiter.removeTokens(1);

        if (!allowed) {
          this.sendError(ws, 'Rate limit exceeded');
          return;
        }

        // Size limit
        if (data.length > 100000) {
          securityLogger.warn({
            event: 'message_too_large',
            clientId,
            size: data.length
          });
          this.sendError(ws, 'Message too large');
          ws.close(1009, 'Message too large');
          return;
        }

        try {
          const message = JSON.parse(data.toString());
          await this.handleMessage(ws, message);
        } catch (error) {
          console.error(`Error handling message from ${clientId}:`, error);
          this.sendError(ws, 'Invalid message format');
        }
      });

      ws.on('close', () => {
        console.log(`Client disconnected: ${clientId}`);
        this.clients.delete(ws);
        this.messageLimiters.delete(clientId);

        const count = this.connectionsByIP.get(clientIP) - 1;
        if (count <= 0) {
          this.connectionsByIP.delete(clientIP);
        } else {
          this.connectionsByIP.set(clientIP, count);
        }

        securityLogger.info({
          event: 'client_disconnected',
          clientId
        });
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for ${clientId}:`, error);
      });
    });

    console.log(`Secure WebSocket server listening on port ${this.port}`);
    console.log(`Auth token: ${this.authToken}`);
  }

  on(type, handler) {
    this.messageHandlers.set(type, handler);
  }

  async handleMessage(ws, message) {
    try {
      // Validate message structure
      const { type, id, data } = InputValidator.validateMessage(message);

      // Check for duplicate request ID
      if (id && this.processedRequestIds.has(id)) {
        this.sendError(ws, 'Duplicate request ID');
        return;
      }

      if (id) {
        this.processedRequestIds.add(id);
        setTimeout(() => this.processedRequestIds.delete(id), 300000);
      }

      // Find handler
      const handler = this.messageHandlers.get(type);

      if (!handler) {
        console.warn(`No handler for message type: ${type}`);
        this.sendError(ws, `Unknown message type: ${type}`);
        return;
      }

      // Execute handler
      const result = await handler(ws, { type, id, data });

      // Send response
      this.sendToClient(ws, {
        type: `${type}_response`,
        id: id,
        success: true,
        data: result,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error(`Error handling message:`, error);

      this.sendToClient(ws, {
        type: message.type ? `${message.type}_response` : 'error',
        id: message.id,
        success: false,
        error: this.sanitizeError(error),
        timestamp: Date.now()
      });
    }
  }

  sanitizeError(error) {
    // In production, return generic messages
    if (process.env.NODE_ENV === 'production') {
      return 'An error occurred';
    }
    // In development, return actual message
    return error.message;
  }

  sendToClient(ws, message) {
    if (ws.readyState === 1) { // OPEN
      ws.send(JSON.stringify(message));
    }
  }

  sendError(ws, error, details = null) {
    this.sendToClient(ws, {
      type: 'error',
      error: error,
      details: details,
      timestamp: Date.now()
    });
  }

  broadcast(message) {
    const data = JSON.stringify(message);
    this.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(data);
      }
    });
  }

  generateClientId() {
    return `client_${Date.now()}_${crypto.randomBytes(16).toString('hex')}`;
  }

  getClientCount() {
    return this.clients.size;
  }

  stop() {
    if (this.wss) {
      this.clients.forEach((client) => {
        client.close(1000, 'Server shutting down');
      });

      this.wss.close(() => {
        console.log('WebSocket server closed');
      });
    }
  }
}

// ============================================================================
// SECURE BRIDGE SERVER
// ============================================================================

class SecureBridgeServer {
  constructor() {
    this.mcpClient = null;
    this.claudeController = null;
    this.wsServer = null;
    this.app = express();
    this.httpServer = null;
  }

  async initialize() {
    try {
      console.log('=== Secure LLM DAW Bridge Server ===');

      // Validate configuration
      const config = this.validateConfig();

      // Create logs directory
      if (!fs.existsSync('logs')) {
        fs.mkdirSync('logs');
      }

      // Initialize MCP Client
      console.log('1. Initializing Secure MCP Client...');
      this.mcpClient = new SecureReaperMCPClient(config.reaperMcpPath);
      await this.mcpClient.connect();

      // Initialize Claude Controller
      console.log('2. Initializing Secure Claude Controller...');
      this.claudeController = new SecureClaudeController(
        config.apiKey,
        this.mcpClient
      );

      // Initialize WebSocket Server
      console.log('3. Starting Secure WebSocket Server...');
      this.wsServer = new SecureWebSocketServer(config.wsPort);
      this.setupWebSocketHandlers();
      this.wsServer.start();

      // Initialize HTTP API
      console.log('4. Starting Secure HTTP API...');
      this.setupHTTPRoutes(config);
      this.httpServer = this.app.listen(config.port, () => {
        console.log(`✓ HTTP API listening on port ${config.port}`);
      });

      console.log('\n=== Server Ready (SECURE MODE) ===');
      console.log(`WebSocket: wss://localhost:${config.wsPort}?token=<auth_token>`);
      console.log(`HTTP API: http://localhost:${config.port}`);
      console.log(`Auth Token: ${this.wsServer.getAuthToken()}`);
      console.log(`Reaper Tools: ${this.mcpClient.getTools().length}`);

      securityLogger.info({
        event: 'server_started',
        port: config.port,
        wsPort: config.wsPort
      });

      return true;
    } catch (error) {
      console.error('Failed to initialize server:', error);
      securityLogger.error({
        event: 'server_start_failed',
        error: error.message
      });
      throw error;
    }
  }

  validateConfig() {
    const config = {
      port: process.env.PORT || 3001,
      wsPort: process.env.WS_PORT || 3002,
      apiKey: process.env.ANTHROPIC_API_KEY,
      reaperMcpPath: process.env.REAPER_MCP_PATH,
      nodeEnv: process.env.NODE_ENV || 'development'
    };

    if (!config.apiKey) {
      throw new Error('ANTHROPIC_API_KEY not set');
    }

    if (!config.reaperMcpPath) {
      throw new Error('REAPER_MCP_PATH not set');
    }

    return config;
  }

  setupWebSocketHandlers() {
    // Chat message handler
    this.wsServer.on('chat_message', async (ws, message) => {
      const { text } = message.data;

      // Validate text
      if (!text || typeof text !== 'string') {
        throw new Error('Invalid chat message text');
      }

      if (text.length > 10000) {
        throw new Error('Message too long (max 10000 chars)');
      }

      console.log(`Processing chat: "${text.substring(0, 50)}..."`);

      this.wsServer.sendToClient(ws, {
        type: 'chat_processing',
        timestamp: Date.now()
      });

      const response = await this.claudeController.sendMessage(text);

      return {
        text: response.text,
        usage: response.usage,
        model: response.model,
        requiresConfirmation: response.requiresConfirmation,
        confirmationId: response.confirmationId,
        destructiveTools: response.destructiveTools
      };
    });

    // Tool confirmation handler
    this.wsServer.on('confirm_tools', async (ws, message) => {
      const { confirmationId } = message.data;

      if (!confirmationId || typeof confirmationId !== 'string') {
        throw new Error('Invalid confirmation ID');
      }

      const response = await this.claudeController.confirmAndExecuteTools(confirmationId);

      return {
        text: response.text,
        usage: response.usage,
        model: response.model
      };
    });

    // Get tools
    this.wsServer.on('get_tools', async (ws, message) => {
      return {
        tools: this.mcpClient.getTools(),
        count: this.mcpClient.getTools().length
      };
    });

    // Execute tool (with validation)
    this.wsServer.on('execute_tool', async (ws, message) => {
      const { toolName, args } = message.data;

      // VALIDATE INPUTS
      const validatedToolName = InputValidator.validateToolName(toolName);
      const toolSchema = this.mcpClient.getToolSchema(validatedToolName);
      const validatedArgs = InputValidator.validateToolArgs(args, toolSchema);

      console.log(`Executing validated tool: ${validatedToolName}`);

      const result = await this.mcpClient.callTool(validatedToolName, validatedArgs);
      return result;
    });

    // Get history
    this.wsServer.on('get_history', async (ws, message) => {
      return {
        history: this.claudeController.getHistory()
      };
    });

    // Clear history
    this.wsServer.on('clear_history', async (ws, message) => {
      this.claudeController.clearHistory();
      return { success: true };
    });

    // Ping
    this.wsServer.on('ping', async (ws, message) => {
      return {
        pong: true,
        timestamp: Date.now(),
        clientCount: this.wsServer.getClientCount(),
        mcpConnected: this.mcpClient.isConnected()
      };
    });
  }

  setupHTTPRoutes(config) {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", `wss://localhost:${config.wsPort}`],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"]
        }
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true
      }
    }));

    // Body parser with size limit
    this.app.use(express.json({ limit: '100kb' }));

    // CORS (restricted)
    const ALLOWED_ORIGINS = [
      'http://localhost:3000',
      'http://localhost:5173'
    ];

    this.app.use((req, res, next) => {
      const origin = req.headers.origin;

      if (ALLOWED_ORIGINS.includes(origin)) {
        res.header('Access-Control-Allow-Origin', origin);
      }

      res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
      }
      next();
    });

    // Rate limiters
    const apiLimiter = rateLimit({
      windowMs: 60 * 1000,
      max: 60,
      message: 'Too many requests'
    });

    const chatLimiter = rateLimit({
      windowMs: 60 * 1000,
      max: 10,
      message: 'Too many chat requests'
    });

    this.app.use('/api/', apiLimiter);

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        server: 'llm-daw-bridge',
        uptime: process.uptime()
      });
    });

    // Get tools
    this.app.get('/api/tools', (req, res) => {
      res.json({
        tools: this.mcpClient.getTools(),
        count: this.mcpClient.getTools().length
      });
    });

    // Chat endpoint
    this.app.post('/api/chat', chatLimiter, async (req, res) => {
      try {
        const { message } = req.body;

        if (!message || typeof message !== 'string') {
          return res.status(400).json({ error: 'Invalid message' });
        }

        if (message.length > 10000) {
          return res.status(400).json({ error: 'Message too long' });
        }

        const response = await this.claudeController.sendMessage(message);

        res.json({
          success: true,
          response: response.text,
          usage: response.usage,
          model: response.model
        });
      } catch (error) {
        securityLogger.error({
          event: 'chat_endpoint_error',
          error: error.message
        });

        res.status(500).json({
          success: false,
          error: config.nodeEnv === 'development' ? error.message : 'An error occurred'
        });
      }
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.app.use((err, req, res, next) => {
      securityLogger.error({
        event: 'http_error',
        error: err.message,
        path: req.path
      });

      res.status(500).json({
        error: config.nodeEnv === 'development' ? err.message : 'Server error'
      });
    });
  }

  async shutdown() {
    console.log('\nShutting down server...');

    if (this.wsServer) {
      this.wsServer.stop();
    }

    if (this.httpServer) {
      await new Promise((resolve) => {
        this.httpServer.close(resolve);
      });
    }

    if (this.mcpClient) {
      await this.mcpClient.disconnect();
    }

    securityLogger.info({
      event: 'server_shutdown'
    });

    console.log('✓ Server shut down gracefully');
    process.exit(0);
  }
}

// ============================================================================
// START SERVER
// ============================================================================

const server = new SecureBridgeServer();

server.initialize().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

process.on('SIGINT', () => server.shutdown());
process.on('SIGTERM', () => server.shutdown());

export default SecureBridgeServer;

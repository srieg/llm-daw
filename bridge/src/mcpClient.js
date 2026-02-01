/**
 * MCP Client for Reaper DAW Integration
 * Connects to total-reaper-mcp server via stdio transport
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export class ReaperMCPClient {
  constructor(reaperMcpPath) {
    this.reaperMcpPath = reaperMcpPath;
    this.client = null;
    this.transport = null;
    this.connected = false;
    this.tools = [];
  }

  /**
   * Connect to the Reaper MCP server
   */
  async connect() {
    try {
      console.log('Connecting to Reaper MCP server...');

      // Create stdio transport to Python MCP server
      this.transport = new StdioClientTransport({
        command: 'python3',
        args: ['-m', 'server.app'],
        cwd: this.reaperMcpPath,
        env: {
          ...process.env,
          // Use dsl-production profile (53 tools with natural language DSL)
          // Other profiles: 'dsl', 'groq-essential', 'full'
          MCP_TOOL_PROFILE: 'dsl-production'
        }
      });

      // Initialize MCP client
      this.client = new Client({
        name: 'llm-daw-bridge',
        version: '1.0.0'
      }, {
        capabilities: {
          tools: {}
        }
      });

      // Connect to server
      await this.client.connect(this.transport);

      // List available tools
      const toolsResponse = await this.client.listTools();
      this.tools = toolsResponse.tools || [];

      this.connected = true;
      console.log(`✓ Connected to Reaper MCP server`);
      console.log(`✓ Loaded ${this.tools.length} tools`);

      return true;
    } catch (error) {
      console.error('Failed to connect to Reaper MCP server:', error);
      this.connected = false;
      throw error;
    }
  }

  /**
   * Disconnect from the Reaper MCP server
   */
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

  /**
   * Get list of available tools
   */
  getTools() {
    return this.tools.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
  }

  /**
   * Call a tool on the Reaper MCP server
   * @param {string} toolName - Name of the tool to call
   * @param {object} args - Arguments for the tool
   * @returns {Promise<object>} Tool execution result
   */
  async callTool(toolName, args = {}) {
    if (!this.connected) {
      throw new Error('Not connected to Reaper MCP server');
    }

    try {
      console.log(`Calling tool: ${toolName}`, args);

      const result = await this.client.callTool({
        name: toolName,
        arguments: args
      });

      console.log(`Tool result:`, result);
      return result;
    } catch (error) {
      console.error(`Error calling tool ${toolName}:`, error);
      throw error;
    }
  }

  /**
   * Check if client is connected
   */
  isConnected() {
    return this.connected;
  }

  /**
   * Get formatted tools for Claude API
   * Converts MCP tool schemas to Anthropic tool format
   */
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

export default ReaperMCPClient;

/**
 * Unit Tests for MCP Client
 * Tests MCP connection, tool discovery, and tool execution
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ReaperMCPClient } from '../../src/mcpClient.js';
import { defaultToolsList } from '../fixtures/tools.js';

// Mock MCP SDK
const mockClient = {
  connect: vi.fn(),
  close: vi.fn(),
  listTools: vi.fn(),
  callTool: vi.fn()
};

const mockTransport = {
  start: vi.fn(),
  close: vi.fn()
};

vi.mock('@modelcontextprotocol/sdk/client/index.js', () => ({
  Client: vi.fn().mockImplementation(() => mockClient)
}));

vi.mock('@modelcontextprotocol/sdk/client/stdio.js', () => ({
  StdioClientTransport: vi.fn().mockImplementation(() => mockTransport)
}));

describe('ReaperMCPClient', () => {
  let mcpClient;
  const testPath = '/test/path/to/reaper-mcp';

  beforeEach(() => {
    vi.clearAllMocks();
    mcpClient = new ReaperMCPClient(testPath);

    // Default mock behaviors
    mockClient.connect.mockResolvedValue(undefined);
    mockClient.listTools.mockResolvedValue({ tools: defaultToolsList });
    mockClient.callTool.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: JSON.stringify({ success: true })
        }
      ]
    });
  });

  afterEach(async () => {
    if (mcpClient.connected) {
      await mcpClient.disconnect();
    }
  });

  describe('Initialization', () => {
    it('should initialize with Reaper MCP path', () => {
      expect(mcpClient.reaperMcpPath).toBe(testPath);
    });

    it('should initialize as disconnected', () => {
      expect(mcpClient.connected).toBe(false);
      expect(mcpClient.isConnected()).toBe(false);
    });

    it('should initialize with empty tools array', () => {
      expect(mcpClient.tools).toEqual([]);
    });

    it('should have null client and transport initially', () => {
      expect(mcpClient.client).toBeNull();
      expect(mcpClient.transport).toBeNull();
    });
  });

  describe('Connection', () => {
    it('should connect to MCP server successfully', async () => {
      const result = await mcpClient.connect();

      expect(result).toBe(true);
      expect(mcpClient.connected).toBe(true);
      expect(mcpClient.isConnected()).toBe(true);
    });

    it('should create client and transport on connect', async () => {
      await mcpClient.connect();

      expect(mcpClient.client).toBeDefined();
      expect(mcpClient.transport).toBeDefined();
    });

    it('should call client.connect with transport', async () => {
      await mcpClient.connect();

      expect(mockClient.connect).toHaveBeenCalledWith(mockTransport);
    });

    it('should list tools after connection', async () => {
      await mcpClient.connect();

      expect(mockClient.listTools).toHaveBeenCalled();
      expect(mcpClient.tools.length).toBe(defaultToolsList.length);
    });

    it('should handle connection failure', async () => {
      mockClient.connect.mockRejectedValue(new Error('Connection failed'));

      await expect(mcpClient.connect()).rejects.toThrow('Connection failed');
      expect(mcpClient.connected).toBe(false);
    });

    it('should use dsl-production profile by default', async () => {
      const { StdioClientTransport } = await import(
        '@modelcontextprotocol/sdk/client/stdio.js'
      );

      await mcpClient.connect();

      const transportCall = StdioClientTransport.mock.calls[0][0];
      expect(transportCall.env.MCP_TOOL_PROFILE).toBe('dsl-production');
    });

    it('should spawn Python process with correct args', async () => {
      const { StdioClientTransport } = await import(
        '@modelcontextprotocol/sdk/client/stdio.js'
      );

      await mcpClient.connect();

      const transportCall = StdioClientTransport.mock.calls[0][0];
      expect(transportCall.command).toBe('python');
      expect(transportCall.args).toContain('-m');
      expect(transportCall.args).toContain('server.app');
      expect(transportCall.cwd).toBe(testPath);
    });
  });

  describe('Tool Discovery', () => {
    beforeEach(async () => {
      await mcpClient.connect();
    });

    it('should return list of available tools', () => {
      const tools = mcpClient.getTools();

      expect(Array.isArray(tools)).toBe(true);
      expect(tools.length).toBe(defaultToolsList.length);
    });

    it('should return tools with correct structure', () => {
      const tools = mcpClient.getTools();

      tools.forEach(tool => {
        expect(tool).toHaveProperty('name');
        expect(tool).toHaveProperty('description');
        expect(tool).toHaveProperty('inputSchema');
      });
    });

    it('should return tools in Claude format', () => {
      const claudeTools = mcpClient.getClaudeTools();

      expect(Array.isArray(claudeTools)).toBe(true);
      expect(claudeTools.length).toBe(defaultToolsList.length);
    });

    it('should format tools for Claude API', () => {
      const claudeTools = mcpClient.getClaudeTools();

      claudeTools.forEach(tool => {
        expect(tool).toHaveProperty('name');
        expect(tool).toHaveProperty('description');
        expect(tool).toHaveProperty('input_schema');
        expect(tool).not.toHaveProperty('inputSchema');
      });
    });

    it('should handle empty tools list', async () => {
      mockClient.listTools.mockResolvedValue({ tools: [] });

      const newClient = new ReaperMCPClient(testPath);
      await newClient.connect();

      expect(newClient.getTools()).toEqual([]);
      expect(newClient.getClaudeTools()).toEqual([]);
    });

    it('should provide default description if missing', () => {
      const toolWithoutDesc = {
        name: 'test_tool',
        inputSchema: { type: 'object', properties: {} }
      };

      mockClient.listTools.mockResolvedValue({ tools: [toolWithoutDesc] });

      const newClient = new ReaperMCPClient(testPath);
      return newClient.connect().then(() => {
        const claudeTools = newClient.getClaudeTools();
        expect(claudeTools[0].description).toContain('Execute test_tool');
      });
    });
  });

  describe('Tool Execution', () => {
    beforeEach(async () => {
      await mcpClient.connect();
    });

    it('should call tool with correct name and args', async () => {
      const toolName = 'set_tempo';
      const args = { bpm: 120 };

      await mcpClient.callTool(toolName, args);

      expect(mockClient.callTool).toHaveBeenCalledWith({
        name: toolName,
        arguments: args
      });
    });

    it('should return tool execution result', async () => {
      const result = await mcpClient.callTool('set_tempo', { bpm: 120 });

      expect(result).toHaveProperty('content');
      expect(Array.isArray(result.content)).toBe(true);
    });

    it('should handle tool execution with no args', async () => {
      await mcpClient.callTool('get_project_info');

      expect(mockClient.callTool).toHaveBeenCalledWith({
        name: 'get_project_info',
        arguments: {}
      });
    });

    it('should throw error if not connected', async () => {
      const disconnectedClient = new ReaperMCPClient(testPath);

      await expect(
        disconnectedClient.callTool('set_tempo', { bpm: 120 })
      ).rejects.toThrow('Not connected to Reaper MCP server');
    });

    it('should handle tool execution errors', async () => {
      mockClient.callTool.mockRejectedValue(new Error('Tool failed'));

      await expect(
        mcpClient.callTool('invalid_tool', {})
      ).rejects.toThrow('Tool failed');
    });

    it('should pass through complex arguments', async () => {
      const complexArgs = {
        track: 1,
        notes: [
          { pitch: 60, start: 0, duration: 1 },
          { pitch: 64, start: 1, duration: 1 }
        ],
        velocity: 100
      };

      await mcpClient.callTool('add_midi_notes', complexArgs);

      expect(mockClient.callTool).toHaveBeenCalledWith({
        name: 'add_midi_notes',
        arguments: complexArgs
      });
    });
  });

  describe('Disconnection', () => {
    beforeEach(async () => {
      await mcpClient.connect();
    });

    it('should disconnect successfully', async () => {
      await mcpClient.disconnect();

      expect(mockClient.close).toHaveBeenCalled();
      expect(mcpClient.connected).toBe(false);
    });

    it('should handle disconnect when not connected', async () => {
      const newClient = new ReaperMCPClient(testPath);

      await expect(newClient.disconnect()).resolves.not.toThrow();
    });

    it('should handle disconnect errors gracefully', async () => {
      mockClient.close.mockRejectedValue(new Error('Disconnect failed'));

      await expect(mcpClient.disconnect()).resolves.not.toThrow();
    });

    it('should set connected to false on disconnect', async () => {
      expect(mcpClient.connected).toBe(true);

      await mcpClient.disconnect();

      expect(mcpClient.connected).toBe(false);
      expect(mcpClient.isConnected()).toBe(false);
    });
  });

  describe('Connection State', () => {
    it('should report connected state correctly', async () => {
      expect(mcpClient.isConnected()).toBe(false);

      await mcpClient.connect();

      expect(mcpClient.isConnected()).toBe(true);

      await mcpClient.disconnect();

      expect(mcpClient.isConnected()).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing tools in response', async () => {
      mockClient.listTools.mockResolvedValue({});

      const newClient = new ReaperMCPClient(testPath);
      await newClient.connect();

      expect(newClient.tools).toEqual([]);
    });

    it('should handle malformed tool schemas', async () => {
      const malformedTools = [
        { name: 'tool1' }, // missing inputSchema
        { description: 'desc' } // missing name
      ];

      mockClient.listTools.mockResolvedValue({ tools: malformedTools });

      const newClient = new ReaperMCPClient(testPath);
      await newClient.connect();

      // Should still connect and store tools as-is
      expect(newClient.tools.length).toBe(2);
    });

    it('should handle tool execution with invalid response', async () => {
      mockClient.callTool.mockResolvedValue(null);

      const result = await mcpClient.callTool('test_tool', {});

      expect(result).toBeNull();
    });
  });

  describe('Multiple Connections', () => {
    it('should handle reconnection', async () => {
      await mcpClient.connect();
      await mcpClient.disconnect();

      mockClient.connect.mockClear();
      mockClient.listTools.mockClear();

      await mcpClient.connect();

      expect(mockClient.connect).toHaveBeenCalled();
      expect(mockClient.listTools).toHaveBeenCalled();
      expect(mcpClient.connected).toBe(true);
    });
  });
});

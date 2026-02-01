/**
 * Mock MCP Client
 * Simulates Reaper MCP server responses for testing
 */

import { vi } from 'vitest';

export class MockMCPClient {
  constructor() {
    this.connect = vi.fn();
    this.disconnect = vi.fn();
    this.callTool = vi.fn();
    this.getTools = vi.fn();
    this.getClaudeTools = vi.fn();
    this.isConnected = vi.fn();
    this.connected = false;
  }

  // Configure default mock behavior
  static createDefaultMock() {
    const mock = new MockMCPClient();

    // Default tools list
    const defaultTools = [
      {
        name: 'create_track',
        description: 'Create a new track in Reaper',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Track name' }
          },
          required: ['name']
        }
      },
      {
        name: 'set_tempo',
        description: 'Set project tempo in BPM',
        inputSchema: {
          type: 'object',
          properties: {
            bpm: { type: 'number', description: 'Tempo in BPM' }
          },
          required: ['bpm']
        }
      },
      {
        name: 'add_midi_note',
        description: 'Add MIDI note to a track',
        inputSchema: {
          type: 'object',
          properties: {
            track: { type: 'number', description: 'Track number' },
            note: { type: 'number', description: 'MIDI note number' },
            start: { type: 'number', description: 'Start time in seconds' },
            duration: { type: 'number', description: 'Duration in seconds' }
          },
          required: ['track', 'note', 'start', 'duration']
        }
      }
    ];

    mock.connect.mockResolvedValue(true);
    mock.disconnect.mockResolvedValue(undefined);
    mock.isConnected.mockReturnValue(true);
    mock.getTools.mockReturnValue(defaultTools);
    mock.getClaudeTools.mockReturnValue(
      defaultTools.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema
      }))
    );

    // Default tool execution returns success
    mock.callTool.mockImplementation((toolName, args) => {
      return Promise.resolve({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              tool: toolName,
              args: args,
              result: `Successfully executed ${toolName}`
            })
          }
        ]
      });
    });

    mock.connected = true;
    return mock;
  }

  // Create mock with connection failure
  static createConnectionFailureMock() {
    const mock = new MockMCPClient();
    mock.connect.mockRejectedValue(new Error('Failed to connect to MCP server'));
    mock.isConnected.mockReturnValue(false);
    mock.connected = false;
    return mock;
  }

  // Create mock with tool execution failure
  static createToolFailureMock(failingToolName) {
    const mock = MockMCPClient.createDefaultMock();

    mock.callTool.mockImplementation((toolName, args) => {
      if (toolName === failingToolName) {
        return Promise.reject(new Error(`Tool ${toolName} execution failed`));
      }
      return Promise.resolve({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              tool: toolName,
              args: args
            })
          }
        ]
      });
    });

    return mock;
  }

  // Create mock with custom tools
  static createCustomToolsMock(tools) {
    const mock = new MockMCPClient();

    mock.connect.mockResolvedValue(true);
    mock.disconnect.mockResolvedValue(undefined);
    mock.isConnected.mockReturnValue(true);
    mock.getTools.mockReturnValue(tools);
    mock.getClaudeTools.mockReturnValue(
      tools.map(tool => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.inputSchema
      }))
    );

    mock.callTool.mockImplementation((toolName, args) => {
      const tool = tools.find(t => t.name === toolName);
      if (!tool) {
        return Promise.reject(new Error(`Tool ${toolName} not found`));
      }
      return Promise.resolve({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              tool: toolName,
              args: args
            })
          }
        ]
      });
    });

    mock.connected = true;
    return mock;
  }
}

// Export for vi.mock usage
export const ReaperMCPClient = MockMCPClient;

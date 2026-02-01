/**
 * Test Tool Fixtures
 * Common test data for MCP tools
 */

export const createTrackTool = {
  name: 'create_track',
  description: 'Create a new track in Reaper',
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Track name' }
    },
    required: ['name']
  }
};

export const setTempoTool = {
  name: 'set_tempo',
  description: 'Set project tempo in BPM',
  inputSchema: {
    type: 'object',
    properties: {
      bpm: { type: 'number', description: 'Tempo in BPM' }
    },
    required: ['bpm']
  }
};

export const addMidiNoteTool = {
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
};

export const addVstTool = {
  name: 'add_vst',
  description: 'Add VST plugin to a track',
  inputSchema: {
    type: 'object',
    properties: {
      track: { type: 'number', description: 'Track number' },
      plugin_name: { type: 'string', description: 'VST plugin name' }
    },
    required: ['track', 'plugin_name']
  }
};

export const defaultToolsList = [
  createTrackTool,
  setTempoTool,
  addMidiNoteTool,
  addVstTool
];

// Claude-formatted tools
export const claudeFormattedTools = defaultToolsList.map(tool => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.inputSchema
}));

// Tool execution results
export const successfulToolResult = (toolName, args) => ({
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

export const failedToolResult = (toolName, error) => ({
  error: error || `Failed to execute ${toolName}`,
  is_error: true
});

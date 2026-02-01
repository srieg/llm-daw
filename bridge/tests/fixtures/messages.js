/**
 * Test Message Fixtures
 * Common test data for WebSocket messages
 */

export const chatMessage = (text = 'Create a lofi beat at 85 BPM', id = 'msg_1') => ({
  type: 'chat_message',
  id: id,
  data: {
    text: text
  },
  timestamp: Date.now()
});

export const getToolsMessage = (id = 'msg_2') => ({
  type: 'get_tools',
  id: id,
  timestamp: Date.now()
});

export const executeToolMessage = (toolName = 'set_tempo', args = { bpm: 120 }, id = 'msg_3') => ({
  type: 'execute_tool',
  id: id,
  data: {
    toolName: toolName,
    args: args
  },
  timestamp: Date.now()
});

export const getHistoryMessage = (id = 'msg_4') => ({
  type: 'get_history',
  id: id,
  timestamp: Date.now()
});

export const clearHistoryMessage = (id = 'msg_5') => ({
  type: 'clear_history',
  id: id,
  timestamp: Date.now()
});

export const pingMessage = (id = 'msg_6') => ({
  type: 'ping',
  id: id,
  timestamp: Date.now()
});

export const invalidMessage = () => ({
  type: 'unknown_message_type',
  id: 'msg_invalid',
  timestamp: Date.now()
});

export const malformedMessage = () => 'not-valid-json{';

// Response message builders
export const chatResponse = (text, success = true, id = 'msg_1') => ({
  type: 'chat_message_response',
  id: id,
  success: success,
  data: {
    text: text,
    usage: {
      input_tokens: 100,
      output_tokens: 50
    },
    model: 'claude-sonnet-4-5-20250929'
  },
  timestamp: expect.any(Number)
});

export const errorResponse = (error, id = 'msg_1') => ({
  type: 'error',
  error: error,
  details: null,
  timestamp: expect.any(Number)
});

export const connectionMessage = (clientId) => ({
  type: 'connection',
  status: 'connected',
  clientId: clientId,
  timestamp: expect.any(Number)
});

export const processingMessage = () => ({
  type: 'chat_processing',
  timestamp: expect.any(Number)
});

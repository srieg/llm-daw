/**
 * Composition Agent
 * Handles track creation, MIDI composition, and arrangement
 */

export class CompositionAgent {
  constructor(anthropic, mcpClient) {
    this.anthropic = anthropic;
    this.mcpClient = mcpClient;
  }

  /**
   * Handle composition request
   */
  async handleRequest(userMessage, context = {}) {
    console.log('Composition Agent processing:', userMessage);

    // Build system prompt for composition
    const systemPrompt = `You are an expert music composer. Create music using Reaper DAW tools.

Available tools:
- dsl_track_create: Create new tracks
- dsl_midi_add_note: Add MIDI notes
- dsl_tempo_set: Set tempo
- dsl_fx_add: Add effects/instruments

Always explain your creative decisions in musical terms.`;

    // Use Claude with tools to compose
    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: userMessage
      }],
      tools: this.mcpClient.getClaudeTools()
    });

    // Execute tools
    let currentResponse = response;
    while (currentResponse.stop_reason === 'tool_use') {
      const toolUses = currentResponse.content.filter(b => b.type === 'tool_use');

      for (const toolUse of toolUses) {
        await this.mcpClient.callTool(toolUse.name, toolUse.input);
      }

      // Continue conversation
      currentResponse = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        system: systemPrompt,
        messages: [
          { role: 'user', content: userMessage },
          { role: 'assistant', content: currentResponse.content },
          {
            role: 'user',
            content: toolUses.map(tu => ({
              type: 'tool_result',
              tool_use_id: tu.id,
              content: 'Success'
            }))
          }
        ],
        tools: this.mcpClient.getClaudeTools()
      });
    }

    const textResponse = currentResponse.content.find(b => b.type === 'text');
    return {
      success: true,
      message: textResponse?.text || 'Composition completed',
      response: currentResponse
    };
  }

  clearHistory() {
    // No history to clear for stateless agent
  }
}

export default CompositionAgent;

/**
 * Mastering Agent
 * Handles final polish, loudness, and mastering
 */

export class MasteringAgent {
  constructor(anthropic, mcpClient) {
    this.anthropic = anthropic;
    this.mcpClient = mcpClient;
  }

  /**
   * Handle mastering request
   */
  async handleRequest(userMessage, context = {}) {
    console.log('Mastering Agent processing:', userMessage);

    const systemPrompt = `You are a mastering engineer. Apply professional mastering to achieve:
- Target loudness (typically -14 LUFS for streaming)
- Balanced frequency response
- Controlled dynamics
- Professional polish

Use REAPER's master track and mastering plugins.`;

    const response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 2048,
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

      currentResponse = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 2048,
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
      message: textResponse?.text || 'Mastering completed',
      response: currentResponse
    };
  }

  clearHistory() {
    // No history to clear
  }
}

export default MasteringAgent;

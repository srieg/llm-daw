/**
 * Claude Controller for Reaper Integration
 * Manages Claude AI conversation and tool execution via MCP
 * Now with multi-agent orchestration and natural language audio processing
 */

import Anthropic from '@anthropic-ai/sdk';
import { MusicProductionOrchestrator } from './agents/orchestrator.js';

export class ClaudeController {
  constructor(apiKey, mcpClient) {
    this.anthropic = new Anthropic({ apiKey });
    this.mcpClient = mcpClient;
    this.conversationHistory = [];
    this.systemPrompt = this.buildSystemPrompt();

    // Initialize multi-agent orchestrator
    this.orchestrator = new MusicProductionOrchestrator(this.anthropic, mcpClient);
    this.useOrchestrator = true; // Toggle for using multi-agent system
  }

  /**
   * Build system prompt for Claude
   */
  buildSystemPrompt() {
    return `You are an AI music producer assistant controlling Reaper DAW through natural conversation.

Your role is to help users create professional music by:

1. Understanding their creative vision and musical intent
2. Making appropriate musical decisions (tempo, key, instruments, arrangement)
3. Using Reaper's tools to create tracks, MIDI, effects, and mixing
4. Explaining your creative choices in accessible musical terms

MUSICAL GUIDELINES:

Tempo Ranges:
- Lofi/Chill: 70-90 BPM
- Hip-hop: 80-110 BPM
- House/Techno: 120-140 BPM
- Drum & Bass: 160-180 BPM

Common Scales:
- C Major: C, D, E, F, G, A, B
- C Minor: C, D, Eb, F, G, Ab, Bb
- C Pentatonic: C, D, E, G, A

Rhythm Patterns (4/4 time):
- Quarter note: Beat 1, 2, 3, 4
- Eighth note: 1 & 2 & 3 & 4 &
- Sixteenth note: 1 e & a 2 e & a

Drum Mapping (General MIDI):
- Kick: C1 (MIDI 36)
- Snare: D1 (MIDI 38)
- Closed Hi-Hat: F#1 (MIDI 42)
- Open Hi-Hat: A#1 (MIDI 46)

Mixing Best Practices:
- Individual track volume: -12 to -6 dB
- Master output: Peak at -3 dB (leave headroom)
- Reverb: Wet mix 15-30% for subtlety
- Delay: Feedback 20-40% to avoid muddiness
- EQ: Cut before boost, high-pass at 80-100 Hz for non-bass instruments

VST PLUGINS:
You have access to professional VST plugins. Common ones include:
- Synths: Serum, Massive, Vital, Dexed
- Reverb: Valhalla VintageVerb, FreeVerb
- Delay: EchoBoy, TAL-Dub
- Compression: TDR Kotelnikov, Rough Rider
- EQ: TDR Nova, Fabfilter Pro-Q

WORKFLOW:
1. Create project and set tempo/time signature
2. Add tracks with appropriate names (e.g., "Kick", "Bass", "Lead Synth")
3. Add MIDI notes/clips for melodies and rhythms
4. Apply VST instruments and effects
5. Mix (volume, pan, EQ, compression)
6. Ask user to play back and iterate based on feedback

Always explain what you're creating in musical terms so the user understands your creative decisions.`;
  }

  /**
   * Send message to Claude and handle tool execution
   */
  async sendMessage(userMessage) {
    // Check if we should use the orchestrator
    if (this.useOrchestrator && this.isAudioProcessingRequest(userMessage)) {
      console.log('Routing to multi-agent orchestrator...');
      return await this.handleWithOrchestrator(userMessage);
    }

    // Add user message to history
    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    try {
      // Get tools from MCP client
      const tools = this.mcpClient.getClaudeTools();

      console.log(`Sending message to Claude with ${tools.length} tools available`);

      // Call Claude API with tool use enabled
      let response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 8192,
        system: this.systemPrompt,
        messages: this.conversationHistory,
        tools: tools
      });

      console.log('Claude response:', {
        stopReason: response.stop_reason,
        contentBlocks: response.content.length
      });

      // Tool execution loop
      while (response.stop_reason === 'tool_use') {
        // Extract tool use blocks
        const toolUseBlocks = response.content.filter(
          block => block.type === 'tool_use'
        );

        console.log(`Executing ${toolUseBlocks.length} tool(s)...`);

        // Add assistant's response to history
        this.conversationHistory.push({
          role: 'assistant',
          content: response.content
        });

        // Execute each tool and collect results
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

            console.log(`✓ Tool ${toolUse.name} executed successfully`);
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

        // Add tool results to history
        this.conversationHistory.push({
          role: 'user',
          content: toolResults
        });

        // Continue conversation with tool results
        response = await this.anthropic.messages.create({
          model: 'claude-sonnet-4-5-20250929',
          max_tokens: 8192,
          system: this.systemPrompt,
          messages: this.conversationHistory,
          tools: tools
        });

        console.log('Claude follow-up:', {
          stopReason: response.stop_reason,
          contentBlocks: response.content.length
        });
      }

      // Add final response to history
      this.conversationHistory.push({
        role: 'assistant',
        content: response.content
      });

      // Extract text response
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
      console.error('Error in Claude conversation:', error);
      throw error;
    }
  }

  /**
   * Check if request is audio processing (should use orchestrator)
   */
  isAudioProcessingRequest(message) {
    const audioKeywords = [
      'warmer', 'brighter', 'darker', 'sizzle', 'clarity', 'punchy', 'muddy',
      'harsh', 'mix', 'compress', 'eq', 'reverb', 'louder', 'quieter',
      'pan', 'stereo', 'wide', 'clean', 'grit', 'fat', 'thin'
    ];

    const lowerMessage = message.toLowerCase();
    return audioKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  /**
   * Handle request with multi-agent orchestrator
   */
  async handleWithOrchestrator(userMessage) {
    try {
      const result = await this.orchestrator.handleRequest(userMessage);

      // Format response for user
      let responseText = '';

      if (result.error) {
        responseText = `Error: ${result.error}`;
      } else if (result.explanation) {
        responseText = result.explanation;
      } else if (result.message) {
        responseText = result.message;
      } else {
        responseText = JSON.stringify(result, null, 2);
      }

      return {
        text: responseText,
        orchestratorResult: result,
        usedOrchestrator: true
      };
    } catch (error) {
      console.error('Orchestrator error:', error);

      // Fallback to standard processing
      console.log('Falling back to standard processing...');
      this.useOrchestrator = false;
      const result = await this.sendMessage(userMessage);
      this.useOrchestrator = true;
      return result;
    }
  }

  /**
   * Clear conversation history
   */
  clearHistory() {
    this.conversationHistory = [];
    if (this.orchestrator) {
      this.orchestrator.clearHistory();
    }
  }

  /**
   * Get conversation history
   */
  getHistory() {
    return this.conversationHistory;
  }

  /**
   * Toggle orchestrator usage
   */
  setUseOrchestrator(enabled) {
    this.useOrchestrator = enabled;
    console.log(`Multi-agent orchestrator ${enabled ? 'enabled' : 'disabled'}`);
  }
}

export default ClaudeController;

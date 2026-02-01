/**
 * Mixing Agent
 * Specialized in audio processing, mixing, and translating subjective audio terms
 * into concrete processing parameters using LLM sampling
 */

import { parseAudioRequest, combineDescriptors, AUDIO_DESCRIPTORS } from '../audioDescriptors.js';
import AudioAnalyzer from '../audioAnalysis.js';

export class MixingAgent {
  constructor(anthropic, mcpClient) {
    this.anthropic = anthropic;
    this.mcpClient = mcpClient;
    this.audioAnalyzer = new AudioAnalyzer();
    this.conversationHistory = [];
  }

  /**
   * Handle mixing request with natural language
   * @param {string} userMessage - e.g., "make the bass warmer, add clarity and sizzle"
   * @param {object} context - Additional context (analysis, track name, etc.)
   * @returns {Promise<object>} Mixing result
   */
  async handleRequest(userMessage, context = {}) {
    console.log('Mixing Agent processing:', userMessage);

    try {
      // Parse the request to extract descriptors and track info
      const parsed = parseAudioRequest(userMessage);

      console.log('Parsed request:', parsed);

      if (!parsed.trackName && !context.trackName) {
        return {
          error: 'Please specify which track to process',
          suggestion: 'Try: "make the bass warmer"',
          parsed
        };
      }

      const trackName = parsed.trackName || context.trackName;

      // Get audio analysis if not provided
      let analysis = context.analysis;
      if (!analysis) {
        try {
          analysis = await this.analyzeTrackAudio(trackName);
        } catch (error) {
          console.warn('Could not analyze audio, proceeding without analysis:', error.message);
        }
      }

      // If we have descriptors, use them directly
      if (parsed.descriptors.length > 0) {
        return await this.applyDescriptors(trackName, parsed.descriptors, analysis);
      }

      // Otherwise, use LLM sampling to interpret the request
      return await this.interpretAndApply(userMessage, trackName, analysis);

    } catch (error) {
      console.error('Mixing Agent error:', error);
      return {
        error: error.message,
        type: 'mixing_error'
      };
    }
  }

  /**
   * Apply descriptors to track
   */
  async applyDescriptors(trackName, descriptors, analysis = null) {
    console.log(`Applying ${descriptors.length} descriptors to ${trackName}`);

    // Combine all descriptor parameters
    const combined = combineDescriptors(descriptors);

    console.log('Combined processing:', combined);

    // Apply EQ
    if (combined.eq && combined.eq.length > 0) {
      await this.applyEQ(trackName, combined.eq);
    }

    // Apply compression
    if (combined.compression) {
      await this.applyCompression(trackName, combined.compression);
    }

    // Apply saturation/harmonic processing
    if (combined.saturation) {
      await this.applySaturation(trackName, combined.saturation);
    }

    // Apply reverb
    if (combined.reverb) {
      await this.applyReverb(trackName, combined.reverb);
    }

    // Apply stereo processing
    if (combined.stereo) {
      await this.applyStereoProcessing(trackName, combined.stereo);
    }

    return {
      success: true,
      trackName,
      descriptors: descriptors.map(d => d.name),
      applied: combined,
      analysis
    };
  }

  /**
   * Use LLM sampling to interpret natural language and suggest processing
   */
  async interpretAndApply(userMessage, trackName, analysis = null) {
    console.log('Using LLM sampling to interpret request...');

    // Build prompt for LLM
    const analysisText = analysis ? JSON.stringify(analysis, null, 2) : 'No audio analysis available';

    const prompt = `You are an expert mixing engineer. Based on this request and audio analysis, suggest specific audio processing.

User Request: "${userMessage}"
Track: ${trackName}

Audio Analysis:
${analysisText}

Available descriptors and their effects:
${this.getDescriptorReference()}

Provide a JSON response with this structure:
{
  "interpretation": "Brief explanation of what the user wants",
  "descriptors": ["warmer", "clarity", "sizzle"],
  "processing": {
    "eq": [{"freq": 250, "q": 1.0, "gain": 3, "type": "bell"}],
    "compression": {"ratio": 2.5, "threshold": -18},
    "saturation": {"amount": 15, "type": "tape"}
  },
  "explanation": "Plain English explanation of what you're doing and why"
}

Focus on addressing the user's request while considering the current audio characteristics.`;

    try {
      const response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      const textContent = response.content.find(block => block.type === 'text');
      if (!textContent) {
        throw new Error('No text response from LLM');
      }

      // Parse JSON response
      const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not find JSON in LLM response');
      }

      const suggestion = JSON.parse(jsonMatch[0]);

      console.log('LLM suggestion:', suggestion);

      // Apply the suggested processing
      const trackProcessing = {
        trackName,
        interpretation: suggestion.interpretation,
        explanation: suggestion.explanation
      };

      if (suggestion.processing.eq) {
        await this.applyEQ(trackName, suggestion.processing.eq);
        trackProcessing.eq_applied = true;
      }

      if (suggestion.processing.compression) {
        await this.applyCompression(trackName, suggestion.processing.compression);
        trackProcessing.compression_applied = true;
      }

      if (suggestion.processing.saturation) {
        await this.applySaturation(trackName, suggestion.processing.saturation);
        trackProcessing.saturation_applied = true;
      }

      return {
        success: true,
        ...trackProcessing,
        suggestion
      };

    } catch (error) {
      console.error('LLM sampling failed:', error);
      throw error;
    }
  }

  /**
   * Analyze track audio
   */
  async analyzeTrackAudio(trackName) {
    // First, export the track audio from REAPER
    const exportPath = await this.exportTrackAudio(trackName);

    // Then analyze it
    const analysis = await this.audioAnalyzer.analyzeAudioFile(exportPath);

    return analysis;
  }

  /**
   * Export track audio from REAPER
   */
  async exportTrackAudio(trackName) {
    // Use REAPER MCP to export track
    // This is a placeholder - actual implementation depends on REAPER MCP capabilities
    const result = await this.mcpClient.callTool('dsl_execute', {
      dsl: `Export track "${trackName}" to /tmp/${trackName.replace(/\s+/g, '_')}.wav`
    });

    return `/tmp/${trackName.replace(/\s+/g, '_')}.wav`;
  }

  /**
   * Apply EQ to track
   */
  async applyEQ(trackName, eqBands) {
    console.log(`Applying EQ to ${trackName}:`, eqBands);

    for (const band of eqBands) {
      // Use REAPER's DSL to add EQ
      const dsl = `Add EQ to "${trackName}" at ${band.freq}Hz, gain ${band.gain}dB, Q ${band.q}`;

      try {
        await this.mcpClient.callTool('dsl_execute', { dsl });
      } catch (error) {
        console.error(`Failed to apply EQ band:`, error);
      }
    }
  }

  /**
   * Apply compression to track
   */
  async applyCompression(trackName, settings) {
    console.log(`Applying compression to ${trackName}:`, settings);

    const dsl = `Add compressor to "${trackName}" with ratio ${settings.ratio}:1, threshold ${settings.threshold}dB`;

    try {
      await this.mcpClient.callTool('dsl_execute', { dsl });
    } catch (error) {
      console.error('Failed to apply compression:', error);
    }
  }

  /**
   * Apply saturation/harmonic processing
   */
  async applySaturation(trackName, settings) {
    console.log(`Applying saturation to ${trackName}:`, settings);

    const dsl = `Add saturation to "${trackName}" with ${settings.amount}% drive`;

    try {
      await this.mcpClient.callTool('dsl_execute', { dsl });
    } catch (error) {
      console.error('Failed to apply saturation:', error);
    }
  }

  /**
   * Apply reverb
   */
  async applyReverb(trackName, settings) {
    console.log(`Applying reverb to ${trackName}:`, settings);

    const dsl = `Add reverb to "${trackName}" with ${settings.wet}% wet mix, ${settings.decay}s decay`;

    try {
      await this.mcpClient.callTool('dsl_execute', { dsl });
    } catch (error) {
      console.error('Failed to apply reverb:', error);
    }
  }

  /**
   * Apply stereo processing
   */
  async applyStereoProcessing(trackName, settings) {
    console.log(`Applying stereo processing to ${trackName}:`, settings);

    const dsl = `Set stereo width for "${trackName}" to ${settings.width}%`;

    try {
      await this.mcpClient.callTool('dsl_execute', { dsl });
    } catch (error) {
      console.error('Failed to apply stereo processing:', error);
    }
  }

  /**
   * Get descriptor reference for LLM
   */
  getDescriptorReference() {
    const descriptors = [];
    for (const [name, params] of Object.entries(AUDIO_DESCRIPTORS)) {
      descriptors.push(`- ${name}: ${params.description || 'No description'}`);
    }
    return descriptors.join('\n');
  }

  /**
   * Clear conversation history
   */
  clearHistory() {
    this.conversationHistory = [];
  }
}

export default MixingAgent;

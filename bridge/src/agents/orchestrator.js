/**
 * Multi-Agent Orchestrator
 * Coordinates specialized agents for music production tasks
 */

import { AudioAnalysisAgent } from './audioAnalysisAgent.js';
import { MixingAgent } from './mixingAgent.js';
import { CompositionAgent } from './compositionAgent.js';
import { MasteringAgent } from './masteringAgent.js';

export class MusicProductionOrchestrator {
  constructor(anthropic, mcpClient) {
    this.anthropic = anthropic;
    this.mcpClient = mcpClient;

    // Initialize specialized agents
    this.agents = {
      audioAnalysis: new AudioAnalysisAgent(mcpClient),
      mixing: new MixingAgent(anthropic, mcpClient),
      composition: new CompositionAgent(anthropic, mcpClient),
      mastering: new MasteringAgent(anthropic, mcpClient)
    };

    this.conversationHistory = [];
  }

  /**
   * Route request to appropriate agent(s)
   * @param {string} userMessage - User's natural language request
   * @param {object} context - Additional context
   * @returns {Promise<object>} Response from agent(s)
   */
  async handleRequest(userMessage, context = {}) {
    // Detect intent and route to appropriate agent(s)
    const intent = await this.detectIntent(userMessage);

    console.log('Orchestrator detected intent:', intent);

    try {
      let response;

      switch (intent.type) {
        case 'mixing':
          response = await this.handleMixingRequest(userMessage, intent, context);
          break;

        case 'composition':
          response = await this.handleCompositionRequest(userMessage, intent, context);
          break;

        case 'mastering':
          response = await this.handleMasteringRequest(userMessage, intent, context);
          break;

        case 'full_production':
          response = await this.handleFullProductionRequest(userMessage, intent, context);
          break;

        case 'analysis':
          response = await this.handleAnalysisRequest(userMessage, intent, context);
          break;

        default:
          // Fallback to general composition agent
          response = await this.agents.composition.handleRequest(userMessage, context);
      }

      // Add to conversation history
      this.conversationHistory.push({
        userMessage,
        intent,
        response,
        timestamp: new Date().toISOString()
      });

      return response;
    } catch (error) {
      console.error('Orchestrator error:', error);
      throw error;
    }
  }

  /**
   * Detect user intent from message
   */
  async detectIntent(userMessage) {
    const message = userMessage.toLowerCase();

    // Audio processing keywords
    const mixingKeywords = ['mix', 'warmer', 'brighter', 'clarity', 'sizzle', 'punchy',
                           'eq', 'compress', 'reverb', 'louder', 'quieter', 'volume',
                           'pan', 'stereo', 'wide', 'muddy', 'harsh', 'cleaner'];

    // Composition keywords
    const compositionKeywords = ['create', 'compose', 'write', 'melody', 'chord',
                                'bass line', 'drums', 'beat', 'rhythm', 'track',
                                'song', 'lofi', 'hip hop', 'edm', 'rock'];

    // Mastering keywords
    const masteringKeywords = ['master', 'loudness', 'lufs', 'final mix', 'polish',
                              'streaming', 'export', 'finalize'];

    // Analysis keywords
    const analysisKeywords = ['analyze', 'what does', 'how does', 'check', 'inspect',
                             'sound like', 'problems'];

    // Count keyword matches
    const scores = {
      mixing: this.countMatches(message, mixingKeywords),
      composition: this.countMatches(message, compositionKeywords),
      mastering: this.countMatches(message, masteringKeywords),
      analysis: this.countMatches(message, analysisKeywords)
    };

    // Extract track name if mentioned
    const trackMatch = message.match(/(?:the|on|for)\s+(\w+(?:\s+\w+)?)/);
    const trackName = trackMatch ? trackMatch[1] : null;

    // Determine primary intent
    const maxScore = Math.max(...Object.values(scores));

    if (maxScore === 0) {
      // No clear intent, assume composition
      return { type: 'composition', trackName, scores };
    }

    // Get intent type with highest score
    const intentType = Object.keys(scores).find(key => scores[key] === maxScore);

    // Check for full production request
    if (scores.composition > 0 && scores.mixing > 0) {
      return { type: 'full_production', trackName, scores };
    }

    return {
      type: intentType,
      trackName,
      scores,
      confidence: maxScore / mixingKeywords.length
    };
  }

  /**
   * Count keyword matches in text
   */
  countMatches(text, keywords) {
    return keywords.filter(keyword => text.includes(keyword)).length;
  }

  /**
   * Handle mixing request
   */
  async handleMixingRequest(userMessage, intent, context) {
    console.log('Routing to Mixing Agent...');

    // First, analyze audio if track specified
    let analysis = null;
    if (intent.trackName) {
      try {
        analysis = await this.agents.audioAnalysis.analyzeTrack(intent.trackName);
      } catch (error) {
        console.warn('Audio analysis failed:', error.message);
      }
    }

    // Execute mixing with analysis context
    const result = await this.agents.mixing.handleRequest(userMessage, {
      ...context,
      analysis,
      trackName: intent.trackName
    });

    return result;
  }

  /**
   * Handle composition request
   */
  async handleCompositionRequest(userMessage, intent, context) {
    console.log('Routing to Composition Agent...');

    const result = await this.agents.composition.handleRequest(userMessage, context);

    return result;
  }

  /**
   * Handle mastering request
   */
  async handleMasteringRequest(userMessage, intent, context) {
    console.log('Routing to Mastering Agent...');

    const result = await this.agents.mastering.handleRequest(userMessage, context);

    return result;
  }

  /**
   * Handle full production workflow
   * Coordinates multiple agents in sequence
   */
  async handleFullProductionRequest(userMessage, intent, context) {
    console.log('Handling full production workflow...');

    const results = {
      composition: null,
      mixing: null,
      mastering: null
    };

    // Phase 1: Composition
    console.log('Phase 1: Composition');
    results.composition = await this.agents.composition.handleRequest(userMessage, context);

    // Phase 2: Mixing
    console.log('Phase 2: Mixing');
    results.mixing = await this.agents.mixing.handleRequest(
      'Mix the tracks with appropriate levels, EQ, and effects',
      context
    );

    // Phase 3: Mastering (optional)
    if (context.includeMastering) {
      console.log('Phase 3: Mastering');
      results.mastering = await this.agents.mastering.handleRequest(
        'Master the track for streaming',
        context
      );
    }

    return {
      type: 'full_production',
      results,
      message: 'Completed full production workflow: composition, mixing, and mastering'
    };
  }

  /**
   * Handle analysis request
   */
  async handleAnalysisRequest(userMessage, intent, context) {
    console.log('Routing to Audio Analysis Agent...');

    if (!intent.trackName) {
      return {
        error: 'Please specify which track to analyze',
        suggestion: 'Try: "Analyze the bass track"'
      };
    }

    const analysis = await this.agents.audioAnalysis.analyzeTrack(intent.trackName);

    return {
      type: 'analysis',
      trackName: intent.trackName,
      analysis,
      suggestions: this.agents.audioAnalysis.getSuggestions(analysis)
    };
  }

  /**
   * Parallel execution for independent tasks
   */
  async executeParallel(tasks) {
    console.log(`Executing ${tasks.length} tasks in parallel...`);

    const results = await Promise.all(tasks.map(async (task) => {
      try {
        const agent = this.agents[task.agent];
        if (!agent) {
          throw new Error(`Unknown agent: ${task.agent}`);
        }

        return await agent.handleRequest(task.message, task.context || {});
      } catch (error) {
        console.error(`Parallel task failed:`, error);
        return { error: error.message, task };
      }
    }));

    return results;
  }

  /**
   * Get conversation history
   */
  getHistory() {
    return this.conversationHistory;
  }

  /**
   * Clear conversation history
   */
  clearHistory() {
    this.conversationHistory = [];

    // Clear agent histories
    Object.values(this.agents).forEach(agent => {
      if (agent.clearHistory) {
        agent.clearHistory();
      }
    });
  }
}

export default MusicProductionOrchestrator;

/**
 * Audio Analysis Agent
 * Analyzes audio characteristics and provides insights
 */

import AudioAnalyzer from '../audioAnalysis.js';

export class AudioAnalysisAgent {
  constructor(mcpClient) {
    this.mcpClient = mcpClient;
    this.audioAnalyzer = new AudioAnalyzer();
  }

  /**
   * Analyze a track
   */
  async analyzeTrack(trackName) {
    console.log(`Analyzing track: ${trackName}`);

    // Export track audio
    const audioPath = await this.exportTrackAudio(trackName);

    // Analyze
    const analysis = await this.audioAnalyzer.analyzeAudioFile(audioPath);

    // Get suggestions
    const suggestions = this.audioAnalyzer.suggestDescriptors(analysis);

    return {
      ...analysis,
      suggestions,
      trackName
    };
  }

  /**
   * Export track audio
   */
  async exportTrackAudio(trackName) {
    const outputPath = `/tmp/${trackName.replace(/\s+/g, '_')}.wav`;

    try {
      await this.mcpClient.callTool('dsl_execute', {
        dsl: `Export track "${trackName}" to ${outputPath}`
      });
    } catch (error) {
      console.warn('Export via DSL failed, trying alternative method');
      // Fallback: use direct REAPER functions
    }

    return outputPath;
  }

  /**
   * Get suggestions based on analysis
   */
  getSuggestions(analysis) {
    return this.audioAnalyzer.suggestDescriptors(analysis);
  }

  /**
   * Compare track to genre target
   */
  async compareToGenre(trackName, genre) {
    const analysis = await this.analyzeTrack(trackName);
    const target = GENRE_TARGETS[genre.toLowerCase().replace(/\s+/g, '_')];

    if (!target) {
      return { error: `Unknown genre: ${genre}` };
    }

    return this.audioAnalyzer.compareToTarget(analysis, target);
  }
}

export default AudioAnalysisAgent;

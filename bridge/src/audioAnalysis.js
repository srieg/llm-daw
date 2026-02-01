/**
 * Audio Analysis Module
 * Analyzes audio files for frequency content, dynamics, and harmonic characteristics
 * Used to inform intelligent mixing decisions
 */

import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';

export class AudioAnalyzer {
  constructor(pythonAnalyzerPath = null) {
    // Path to Python audio analysis script (using librosa/scipy)
    this.pythonAnalyzerPath = pythonAnalyzerPath ||
      path.join(process.env.REAPER_MCP_PATH || '', 'server', 'audio_analysis.py');
  }

  /**
   * Analyze audio file and return comprehensive metrics
   * @param {string} audioFilePath - Path to audio file
   * @returns {Promise<Object>} Analysis results
   */
  async analyzeAudioFile(audioFilePath) {
    try {
      // Use Python script with librosa for detailed analysis
      const analysis = await this.runPythonAnalysis(audioFilePath);

      // Calculate derived metrics
      const metrics = this.calculateMetrics(analysis);

      return {
        ...analysis,
        ...metrics,
        filePath: audioFilePath,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Audio analysis failed:', error);
      throw new Error(`Audio analysis failed: ${error.message}`);
    }
  }

  /**
   * Run Python analysis script
   */
  async runPythonAnalysis(audioFilePath) {
    return new Promise((resolve, reject) => {
      const pythonProcess = spawn('python3', [
        this.pythonAnalyzerPath,
        audioFilePath
      ]);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pythonProcess.on('close', (code) => {
        if (code !== 0) {
          reject(new Error(`Python analysis failed: ${stderr}`));
        } else {
          try {
            const result = JSON.parse(stdout);
            resolve(result);
          } catch (err) {
            reject(new Error(`Failed to parse analysis result: ${err.message}`));
          }
        }
      });

      pythonProcess.on('error', (err) => {
        reject(new Error(`Failed to spawn Python process: ${err.message}`));
      });
    });
  }

  /**
   * Calculate high-level metrics from raw analysis
   */
  calculateMetrics(analysis) {
    const metrics = {};

    // Brightness: spectral centroid normalized (0-1)
    if (analysis.spectral_centroid) {
      metrics.brightness = Math.min(analysis.spectral_centroid / 10000, 1.0);
    }

    // Warmth: inverse of brightness, weighted by low-mid energy
    if (analysis.frequency_bands) {
      const lowMidEnergy = (analysis.frequency_bands.low_mid || 0);
      metrics.warmth = (1 - metrics.brightness) * (0.5 + lowMidEnergy * 0.5);
    }

    // Clarity: based on spectral flatness and high-mid energy
    if (analysis.spectral_flatness && analysis.frequency_bands) {
      const highMidEnergy = analysis.frequency_bands.high_mid || 0;
      metrics.clarity = analysis.spectral_flatness * highMidEnergy;
    }

    // Punchiness: based on transient strength and dynamic range
    if (analysis.transient_strength && analysis.dynamic_range) {
      metrics.punchiness = analysis.transient_strength *
        Math.min(analysis.dynamic_range / 20, 1.0);
    }

    // Muddiness: excessive low-mid energy relative to total
    if (analysis.frequency_bands) {
      const lowMid = analysis.frequency_bands.low_mid || 0;
      const total = Object.values(analysis.frequency_bands).reduce((a, b) => a + b, 0);
      metrics.muddiness = total > 0 ? lowMid / total : 0;
    }

    // Harshness: excessive energy in 2-5kHz range
    if (analysis.frequency_bands) {
      const highMid = analysis.frequency_bands.high_mid || 0;
      metrics.harshness = highMid > 0.7 ? (highMid - 0.7) * 2 : 0;
    }

    // Stereo width: 0 = mono, 1 = wide
    if (analysis.stereo_width !== undefined) {
      metrics.stereoWidth = analysis.stereo_width;
    }

    // Harmonic richness: THD and harmonic count
    if (analysis.harmonic_content) {
      metrics.harmonicRichness = analysis.harmonic_content.thd || 0;
    }

    return metrics;
  }

  /**
   * Get descriptor suggestions based on analysis
   * Returns array of descriptors that apply to this audio
   */
  suggestDescriptors(analysis) {
    const suggestions = [];

    // Brightness/Darkness
    if (analysis.brightness > 0.7) {
      suggestions.push({ descriptor: 'bright', confidence: analysis.brightness });
    } else if (analysis.brightness < 0.3) {
      suggestions.push({ descriptor: 'dark', confidence: 1 - analysis.brightness });
    }

    // Warmth
    if (analysis.warmth > 0.6) {
      suggestions.push({ descriptor: 'warm', confidence: analysis.warmth });
    }

    // Clarity
    if (analysis.clarity < 0.3) {
      suggestions.push({ descriptor: 'muddy', confidence: 1 - analysis.clarity, isProblem: true });
    } else if (analysis.clarity > 0.7) {
      suggestions.push({ descriptor: 'clear', confidence: analysis.clarity });
    }

    // Punchiness
    if (analysis.punchiness > 0.6) {
      suggestions.push({ descriptor: 'punchy', confidence: analysis.punchiness });
    } else if (analysis.punchiness < 0.3) {
      suggestions.push({ descriptor: 'soft', confidence: 1 - analysis.punchiness });
    }

    // Muddiness (problem)
    if (analysis.muddiness > 0.4) {
      suggestions.push({ descriptor: 'muddy', confidence: analysis.muddiness, isProblem: true });
    }

    // Harshness (problem)
    if (analysis.harshness > 0.5) {
      suggestions.push({ descriptor: 'harsh', confidence: analysis.harshness, isProblem: true });
    }

    // Stereo width
    if (analysis.stereoWidth < 0.3) {
      suggestions.push({ descriptor: 'mono', confidence: 1 - analysis.stereoWidth });
    } else if (analysis.stereoWidth > 0.7) {
      suggestions.push({ descriptor: 'wide', confidence: analysis.stereoWidth });
    }

    // Harmonic content
    if (analysis.harmonicRichness > 0.3) {
      suggestions.push({ descriptor: 'rich', confidence: analysis.harmonicRichness });
    }

    return suggestions;
  }

  /**
   * Compare audio to target characteristics
   * Returns deltas and recommended processing
   */
  compareToTarget(currentAnalysis, targetCharacteristics) {
    const deltas = {};
    const recommendations = [];

    for (const [characteristic, targetValue] of Object.entries(targetCharacteristics)) {
      const currentValue = currentAnalysis[characteristic] || 0;
      const delta = targetValue - currentValue;

      deltas[characteristic] = delta;

      // Generate recommendations based on deltas
      if (Math.abs(delta) > 0.2) {
        if (characteristic === 'warmth' && delta > 0) {
          recommendations.push({
            action: 'increase_warmth',
            magnitude: delta,
            descriptor: 'warmer'
          });
        } else if (characteristic === 'brightness' && delta > 0) {
          recommendations.push({
            action: 'increase_brightness',
            magnitude: delta,
            descriptor: 'brighter'
          });
        } else if (characteristic === 'clarity' && delta > 0) {
          recommendations.push({
            action: 'increase_clarity',
            magnitude: delta,
            descriptor: 'clarity'
          });
        } else if (characteristic === 'punchiness' && delta > 0) {
          recommendations.push({
            action: 'increase_punch',
            magnitude: delta,
            descriptor: 'punchy'
          });
        }
      }
    }

    return {
      deltas,
      recommendations,
      currentAnalysis,
      targetCharacteristics
    };
  }

  /**
   * Simple frequency analysis without Python (fallback)
   * Uses basic web audio API concepts (would need browser environment)
   */
  async simpleFrequencyAnalysis(audioBuffer) {
    // This is a placeholder for client-side analysis
    // In a real implementation, you'd use Web Audio API's AnalyserNode
    throw new Error('Simple frequency analysis not yet implemented - use Python analysis');
  }
}

/**
 * Frequency band definitions
 */
export const FREQUENCY_BANDS = {
  sub_bass: { min: 20, max: 60, description: 'Sub bass frequencies' },
  bass: { min: 60, max: 250, description: 'Bass frequencies' },
  low_mid: { min: 250, max: 500, description: 'Low midrange (warmth/muddiness)' },
  mid: { min: 500, max: 2000, description: 'Midrange (body)' },
  high_mid: { min: 2000, max: 6000, description: 'High midrange (presence/harshness)' },
  high: { min: 6000, max: 20000, description: 'High frequencies (air/sizzle)' }
};

/**
 * Genre-specific target profiles
 */
export const GENRE_TARGETS = {
  lofi_hip_hop: {
    brightness: 0.3,
    warmth: 0.8,
    clarity: 0.5,
    stereoWidth: 0.6,
    harmonicRichness: 0.6
  },

  edm: {
    brightness: 0.7,
    warmth: 0.4,
    clarity: 0.8,
    punchiness: 0.9,
    stereoWidth: 0.8
  },

  rock: {
    brightness: 0.6,
    warmth: 0.6,
    clarity: 0.7,
    punchiness: 0.8,
    harmonicRichness: 0.7
  },

  jazz: {
    brightness: 0.5,
    warmth: 0.7,
    clarity: 0.9,
    stereoWidth: 0.7,
    harmonicRichness: 0.5
  },

  pop: {
    brightness: 0.6,
    warmth: 0.5,
    clarity: 0.9,
    punchiness: 0.7,
    stereoWidth: 0.7
  }
};

export default AudioAnalyzer;

/**
 * Reference Matching System
 * Core logic for "make my voice sound like X" feature
 */

import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';

export class ReferenceMatchingSystem {
  constructor(pythonScriptPath = null) {
    this.pythonScriptPath = pythonScriptPath ||
      path.join(process.env.REAPER_MCP_PATH || '', 'server', 'reference_analysis.py');
  }

  /**
   * Analyze a reference track
   * @param {string} referenceAudioPath - Path to reference audio file
   * @param {boolean} isIsolatedVocal - Whether audio is already isolated vocal
   * @returns {Promise<object>} Reference analysis
   */
  async analyzeReference(referenceAudioPath, isIsolatedVocal = false) {
    console.log(`Analyzing reference: ${referenceAudioPath}`);

    const analysis = await this.runPythonAnalysis(referenceAudioPath, isIsolatedVocal);

    if (analysis.error) {
      throw new Error(`Reference analysis failed: ${analysis.error}`);
    }

    return analysis;
  }

  /**
   * Compare user vocals to reference and get processing delta
   */
  async compareToReference(userVocalPath, referenceFeatures) {
    console.log('Comparing user vocals to reference...');

    // Analyze user vocals
    const userFeatures = await this.runPythonAnalysis(userVocalPath, true);

    if (userFeatures.error) {
      throw new Error(`User vocal analysis failed: ${userFeatures.error}`);
    }

    // Calculate delta using Python script
    const comparison = await this.calculateComparison(userFeatures, referenceFeatures);

    return {
      userFeatures,
      referenceFeatures,
      similarity: comparison.overall_similarity,
      componentSimilarities: comparison.component_similarities,
      delta: comparison.delta
    };
  }

  /**
   * Generate processing chain from delta
   */
  generateProcessingChain(delta) {
    const chain = {
      eq: [],
      compression: null,
      saturation: null,
      reverb: null,
      explanation: []
    };

    // EQ adjustments
    if (delta.eq_adjustments && delta.eq_adjustments.length > 0) {
      chain.eq = delta.eq_adjustments.map(adj => ({
        freq: adj.frequency,
        q: adj.q || 1.5,
        gain: adj.adjustment_db,
        type: 'bell'
      }));

      chain.explanation.push(
        `EQ: ${delta.eq_adjustments.length} frequency adjustments to match reference`
      );
    }

    // Compression adjustments
    if (delta.compression_adjustments) {
      const comp = delta.compression_adjustments;

      if (Math.abs(comp.ratio_change) > 0.5) {
        chain.compression = {
          ratio: Math.max(1.5, comp.ratio_change + 3.0),  // Base ratio
          threshold: comp.threshold_change || -18,
          attack: 10,
          release: 100
        };

        chain.explanation.push(
          `Compression: Adjusted to match reference dynamics (ratio change: ${comp.ratio_change.toFixed(1)})`
        );
      }
    }

    // Tonal adjustments (translate to processing)
    if (delta.tonal_adjustments) {
      const tonal = delta.tonal_adjustments;

      // Brightness adjustment
      if (Math.abs(tonal.brightness_change) > 0.1) {
        const brightAdj = tonal.brightness_change > 0 ?
          { freq: 8000, q: 1.0, gain: tonal.brightness_change * 6, type: 'high_shelf' } :
          { freq: 8000, q: 1.0, gain: tonal.brightness_change * 6, type: 'high_shelf' };

        chain.eq.push(brightAdj);
        chain.explanation.push(
          tonal.brightness_change > 0 ? 'Adding brightness' : 'Reducing brightness'
        );
      }

      // Warmth adjustment
      if (Math.abs(tonal.warmth_change) > 0.1) {
        const warmAdj = tonal.warmth_change > 0 ?
          { freq: 300, q: 1.0, gain: tonal.warmth_change * 5, type: 'low_shelf' } :
          { freq: 300, q: 1.0, gain: tonal.warmth_change * 5, type: 'low_shelf' };

        chain.eq.push(warmAdj);
        chain.explanation.push(
          tonal.warmth_change > 0 ? 'Adding warmth' : 'Reducing warmth'
        );
      }

      // Presence adjustment
      if (Math.abs(tonal.presence_change) > 0.1) {
        const presAdj = {
          freq: 3000,
          q: 1.5,
          gain: tonal.presence_change * 6,
          type: 'bell'
        };

        chain.eq.push(presAdj);
        chain.explanation.push(
          tonal.presence_change > 0 ? 'Adding presence' : 'Reducing presence'
        );
      }
    }

    return chain;
  }

  /**
   * Calculate match quality score
   */
  calculateMatchQuality(currentFeatures, targetFeatures) {
    // Simple similarity calculation
    // In production, use the Python comparison function

    const brightnessDiff = Math.abs(currentFeatures.brightness - targetFeatures.brightness);
    const warmthDiff = Math.abs(currentFeatures.warmth - targetFeatures.warmth);
    const presenceDiff = Math.abs(currentFeatures.presence - targetFeatures.presence);

    const avgDiff = (brightnessDiff + warmthDiff + presenceDiff) / 3;
    const similarity = 1.0 - avgDiff;

    return Math.max(0, Math.min(1, similarity));
  }

  /**
   * Run Python analysis script
   */
  async runPythonAnalysis(audioPath, isIsolatedVocal = true) {
    return new Promise((resolve, reject) => {
      const pythonProcess = spawn('python3', [
        this.pythonScriptPath,
        audioPath,
        isIsolatedVocal ? 'true' : 'false'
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
   * Calculate comparison between two feature sets
   */
  async calculateComparison(features1, features2) {
    // For now, do comparison in JavaScript
    // Could also add a Python comparison function

    const eqSim = this.calculateEQSimilarity(features1.eq_curve, features2.eq_curve);
    const compSim = this.calculateCompressionSimilarity(
      features1.compression_profile,
      features2.compression_profile
    );
    const tonalSim = this.calculateTonalSimilarity(features1, features2);

    const overallSimilarity = eqSim * 0.4 + compSim * 0.3 + tonalSim * 0.3;

    // Calculate delta
    const delta = this.calculateDelta(features1, features2);

    return {
      overall_similarity: overallSimilarity,
      component_similarities: {
        eq: eqSim,
        compression: compSim,
        tonal: tonalSim
      },
      delta
    };
  }

  calculateEQSimilarity(eq1, eq2) {
    if (!eq1 || !eq2 || eq1.length !== eq2.length) return 0;

    const levels1 = eq1.map(b => b.level_db);
    const levels2 = eq2.map(b => b.level_db);

    // Calculate correlation
    const mean1 = levels1.reduce((a, b) => a + b) / levels1.length;
    const mean2 = levels2.reduce((a, b) => a + b) / levels2.length;

    let numerator = 0;
    let denom1 = 0;
    let denom2 = 0;

    for (let i = 0; i < levels1.length; i++) {
      numerator += (levels1[i] - mean1) * (levels2[i] - mean2);
      denom1 += Math.pow(levels1[i] - mean1, 2);
      denom2 += Math.pow(levels2[i] - mean2, 2);
    }

    const correlation = numerator / Math.sqrt(denom1 * denom2);
    return (correlation + 1) / 2;  // Convert to 0-1
  }

  calculateCompressionSimilarity(comp1, comp2) {
    const ratioDiff = Math.abs(comp1.ratio - comp2.ratio) / 8.0;
    const drDiff = Math.abs(comp1.dynamic_range_db - comp2.dynamic_range_db) / 40.0;

    return Math.max(0, 1.0 - (ratioDiff + drDiff) / 2);
  }

  calculateTonalSimilarity(f1, f2) {
    const brightnessDiff = Math.abs(f1.brightness - f2.brightness);
    const warmthDiff = Math.abs(f1.warmth - f2.warmth);
    const presenceDiff = Math.abs(f1.presence - f2.presence);

    return 1.0 - (brightnessDiff + warmthDiff + presenceDiff) / 3;
  }

  calculateDelta(current, target) {
    const delta = {
      eq_adjustments: [],
      compression_adjustments: {},
      tonal_adjustments: {}
    };

    // EQ delta
    if (current.eq_curve && target.eq_curve) {
      for (let i = 0; i < current.eq_curve.length && i < target.eq_curve.length; i++) {
        const currBand = current.eq_curve[i];
        const targetBand = target.eq_curve[i];
        const levelDiff = targetBand.level_db - currBand.level_db;

        if (Math.abs(levelDiff) > 1.0) {
          delta.eq_adjustments.push({
            frequency: targetBand.frequency,
            adjustment_db: levelDiff,
            q: 1.5
          });
        }
      }
    }

    // Compression delta
    if (current.compression_profile && target.compression_profile) {
      delta.compression_adjustments = {
        ratio_change: target.compression_profile.ratio - current.compression_profile.ratio,
        threshold_change: target.compression_profile.threshold_db - current.compression_profile.threshold_db
      };
    }

    // Tonal delta
    delta.tonal_adjustments = {
      brightness_change: target.brightness - current.brightness,
      warmth_change: target.warmth - current.warmth,
      presence_change: target.presence - current.presence
    };

    return delta;
  }
}

export default ReferenceMatchingSystem;

/**
 * Audio Descriptors Knowledge Base
 * Maps subjective audio terms to objective processing parameters
 */

export const AUDIO_DESCRIPTORS = {
  // Tonal/Frequency Descriptors
  warmer: {
    description: 'Boost low-mid frequencies, reduce harsh highs',
    eq: [
      { freq: 250, q: 1.0, gain: 3, type: 'bell' },
      { freq: 400, q: 0.7, gain: 2, type: 'bell' },
      { freq: 8000, q: 0.5, gain: -2, type: 'high_shelf' }
    ],
    saturation: { amount: 10, type: 'tape' }
  },

  brighter: {
    description: 'Boost high frequencies for sparkle and air',
    eq: [
      { freq: 5000, q: 1.5, gain: 2, type: 'bell' },
      { freq: 10000, q: 1.0, gain: 3, type: 'high_shelf' }
    ]
  },

  darker: {
    description: 'Reduce high frequencies, emphasize lows',
    eq: [
      { freq: 8000, q: 0.5, gain: -4, type: 'high_shelf' },
      { freq: 200, q: 1.0, gain: 2, type: 'low_shelf' }
    ]
  },

  sizzle: {
    description: 'Add harmonic content and high-frequency sparkle',
    eq: [
      { freq: 8000, q: 1.5, gain: 3, type: 'bell' },
      { freq: 12000, q: 2.0, gain: 2, type: 'bell' }
    ],
    saturation: { amount: 20, type: 'harmonic_exciter' },
    harmonic: { freq: 8000, drive: 25 }
  },

  // Clarity/Presence Descriptors
  clarity: {
    description: 'Enhance mid-range presence, reduce muddiness',
    eq: [
      { freq: 2500, q: 2.0, gain: 2, type: 'bell' },
      { freq: 500, q: 3.0, gain: -3, type: 'bell' },
      { freq: 300, q: 2.0, gain: -2, type: 'bell' }
    ],
    compression: { ratio: 2.5, threshold: -18, attack: 10, release: 100 }
  },

  muddy: {
    description: 'Excessive low-mid frequencies (needs cutting)',
    eq: [
      { freq: 250, q: 2.0, gain: -4, type: 'bell' },
      { freq: 400, q: 1.5, gain: -3, type: 'bell' }
    ],
    problem: true
  },

  presence: {
    description: 'Forward, in-your-face quality',
    eq: [
      { freq: 3000, q: 2.0, gain: 3, type: 'bell' },
      { freq: 5000, q: 1.5, gain: 2, type: 'bell' }
    ],
    compression: { ratio: 3.0, threshold: -15 }
  },

  // Dynamic Descriptors
  punchy: {
    description: 'Strong transients and attack',
    compression: {
      ratio: 4.0,
      threshold: -12,
      attack: 3,
      release: 80,
      knee: 2
    },
    transient: { attack: 15, sustain: -10 }
  },

  smooth: {
    description: 'Gentle, controlled dynamics',
    compression: {
      ratio: 2.0,
      threshold: -20,
      attack: 30,
      release: 200,
      knee: 6
    },
    eq: [
      { freq: 6000, q: 1.0, gain: -1, type: 'high_shelf' }
    ]
  },

  aggressive: {
    description: 'Hard-hitting, compressed, distorted',
    compression: {
      ratio: 8.0,
      threshold: -18,
      attack: 1,
      release: 50,
      knee: 0
    },
    saturation: { amount: 35, type: 'hard_clip' }
  },

  // Spatial Descriptors
  wide: {
    description: 'Expand stereo image',
    stereo: { width: 150, method: 'mid_side' },
    delay: { time: 15, feedback: 0, mix: 20, ping_pong: true }
  },

  narrow: {
    description: 'Mono or centered image',
    stereo: { width: 50, method: 'mid_side' }
  },

  spacious: {
    description: 'Reverberant, large space',
    reverb: {
      room_size: 0.8,
      decay: 3.5,
      pre_delay: 30,
      wet: 30,
      type: 'hall'
    }
  },

  dry: {
    description: 'Minimal reverb and space',
    reverb: { wet: 5, room_size: 0.2, decay: 0.8 }
  },

  // Harmonic Content
  grit: {
    description: 'Subtle distortion and character',
    saturation: { amount: 25, type: 'tube' },
    eq: [
      { freq: 1000, q: 0.5, gain: 1, type: 'bell' }
    ]
  },

  clean: {
    description: 'Pristine, uncolored sound',
    saturation: { amount: 0 },
    // Often means reducing existing saturation/distortion
  },

  fat: {
    description: 'Full, thick, rich sound',
    eq: [
      { freq: 100, q: 1.5, gain: 3, type: 'low_shelf' },
      { freq: 200, q: 1.0, gain: 2, type: 'bell' }
    ],
    saturation: { amount: 15, type: 'tape' },
    compression: { ratio: 2.5, threshold: -16 }
  },

  thin: {
    description: 'Lacks body and fullness (needs fixing)',
    eq: [
      { freq: 200, q: 1.5, gain: 4, type: 'bell' },
      { freq: 400, q: 1.0, gain: 2, type: 'bell' }
    ],
    problem: true
  },

  // Frequency-Specific Issues
  boxy: {
    description: 'Resonance in 200-500Hz range',
    eq: [
      { freq: 300, q: 3.0, gain: -4, type: 'bell' },
      { freq: 400, q: 2.5, gain: -3, type: 'bell' }
    ],
    problem: true
  },

  harsh: {
    description: 'Unpleasant high-mid frequencies',
    eq: [
      { freq: 3000, q: 2.5, gain: -3, type: 'bell' },
      { freq: 4000, q: 2.0, gain: -2, type: 'bell' }
    ],
    de_esser: { freq: 6000, threshold: -20 },
    problem: true
  },

  nasal: {
    description: 'Resonance around 1kHz',
    eq: [
      { freq: 1000, q: 4.0, gain: -4, type: 'bell' }
    ],
    problem: true
  },

  // Genre-Specific
  lofi: {
    description: 'Degraded, vintage sound',
    eq: [
      { freq: 100, q: 0.5, gain: -2, type: 'high_pass' },
      { freq: 8000, q: 0.5, gain: -6, type: 'low_pass' }
    ],
    saturation: { amount: 20, type: 'tape' },
    bit_crush: { bits: 12, sample_rate_reduction: 0.5 }
  },

  hifi: {
    description: 'High-fidelity, pristine sound',
    eq: [
      { freq: 20, q: 0.5, gain: 0, type: 'high_pass' },
      { freq: 20000, q: 0.5, gain: 0, type: 'low_pass' }
    ]
  }
};

/**
 * Instrument-specific descriptors
 */
export const INSTRUMENT_DESCRIPTORS = {
  bass: {
    sub: { eq: [{ freq: 60, q: 1.5, gain: 4, type: 'bell' }] },
    thick: { eq: [{ freq: 100, q: 1.0, gain: 3, type: 'bell' }], saturation: { amount: 15 } },
    growl: { saturation: { amount: 30, type: 'distortion' }, eq: [{ freq: 800, q: 1.5, gain: 3, type: 'bell' }] }
  },

  vocals: {
    intimate: { compression: { ratio: 4.0, threshold: -18 }, eq: [{ freq: 3000, q: 1.0, gain: 2, type: 'bell' }] },
    airy: { eq: [{ freq: 12000, q: 1.5, gain: 3, type: 'bell' }] },
    powerful: { compression: { ratio: 6.0, threshold: -12 }, saturation: { amount: 10 } }
  },

  drums: {
    tight: { compression: { ratio: 5.0, threshold: -10, attack: 1, release: 50 } },
    roomy: { reverb: { room_size: 0.6, decay: 1.5, wet: 25 } }
  }
};

/**
 * Get processing parameters for a descriptor
 */
export function getDescriptorParams(descriptor, instrument = null) {
  // Check instrument-specific first
  if (instrument && INSTRUMENT_DESCRIPTORS[instrument]?.[descriptor]) {
    return INSTRUMENT_DESCRIPTORS[instrument][descriptor];
  }

  // Fall back to general descriptor
  return AUDIO_DESCRIPTORS[descriptor] || null;
}

/**
 * Parse natural language audio request into descriptors
 * e.g., "make the bass warmer and punchier" -> ['warmer', 'punchy']
 */
export function parseAudioRequest(text) {
  const lowercaseText = text.toLowerCase();
  const foundDescriptors = [];

  // Find all matching descriptors
  for (const [descriptor, params] of Object.entries(AUDIO_DESCRIPTORS)) {
    if (lowercaseText.includes(descriptor)) {
      foundDescriptors.push({
        name: descriptor,
        params,
        isProblem: params.problem || false
      });
    }
  }

  // Detect track/instrument name
  const trackMatch = text.match(/(?:the|on|for)\s+(\w+(?:\s+\w+)?)/i);
  const trackName = trackMatch ? trackMatch[1] : null;

  // Detect instrument type
  let instrumentType = null;
  const instruments = ['bass', 'vocals', 'drums', 'kick', 'snare', 'hi-hat', 'lead', 'pad'];
  for (const inst of instruments) {
    if (lowercaseText.includes(inst)) {
      instrumentType = inst;
      break;
    }
  }

  return {
    descriptors: foundDescriptors,
    trackName,
    instrumentType,
    originalText: text
  };
}

/**
 * Combine multiple descriptors into a single processing chain
 */
export function combineDescriptors(descriptors) {
  const combined = {
    eq: [],
    compression: null,
    saturation: null,
    reverb: null,
    stereo: null,
    harmonic: null
  };

  for (const descriptor of descriptors) {
    const params = descriptor.params || descriptor;

    // Combine EQ bands
    if (params.eq) {
      combined.eq.push(...params.eq);
    }

    // Use last compression settings (or combine intelligently)
    if (params.compression) {
      combined.compression = params.compression;
    }

    // Use last saturation (or combine)
    if (params.saturation) {
      combined.saturation = params.saturation;
    }

    // Use last reverb
    if (params.reverb) {
      combined.reverb = params.reverb;
    }

    // Use last stereo
    if (params.stereo) {
      combined.stereo = params.stereo;
    }

    // Use last harmonic
    if (params.harmonic) {
      combined.harmonic = params.harmonic;
    }
  }

  return combined;
}

export default {
  AUDIO_DESCRIPTORS,
  INSTRUMENT_DESCRIPTORS,
  getDescriptorParams,
  parseAudioRequest,
  combineDescriptors
};

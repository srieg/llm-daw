/**
 * MPE (MIDI Polyphonic Expression) Type Definitions
 *
 * MPE allows per-note control of pitch, pressure, and slide (timbre).
 * Each note gets its own MIDI channel (2-16) for independent expression.
 *
 * Reference: https://www.midi.org/midi-articles/midi-polyphonic-expression-mpe
 */

// ============================================================================
// Core MPE Types
// ============================================================================

/**
 * MPE expression data for a single note
 * All values are normalized 0-1 unless otherwise specified
 */
export interface MPEExpression {
  /** Per-note pitch bend in semitones (-48 to +48) */
  pitchBend?: number
  /** Per-note pressure/aftertouch (0-1) */
  pressure?: number
  /** Per-note slide/CC74 - controls timbre (0-1) */
  slide?: number
  /** Initial strike velocity (0-1) */
  strikeVelocity?: number
  /** Release velocity (0-1) */
  liftVelocity?: number
}

/**
 * Time-varying expression curve for continuous modulation
 */
export interface MPEExpressionCurve {
  /** Time offset from note start in bars */
  time: number
  /** Expression values at this point */
  expression: MPEExpression
}

/**
 * Extended Note type with MPE expression support
 */
export interface MPENote {
  /** Standard note name (e.g., "C4", "D#5") */
  note: string
  /** Start time in bars */
  time: number
  /** Duration in bars */
  duration: number
  /** Initial velocity 0-1 */
  velocity: number
  /** Initial MPE expression (applied at note-on) */
  expression?: MPEExpression
  /** Time-varying expression automation */
  expressionCurve?: MPEExpressionCurve[]
}

// ============================================================================
// MPE Zone Configuration
// ============================================================================

/**
 * MPE Zone types
 * - 'lower': Uses channels 2-8 (or custom range)
 * - 'upper': Uses channels 9-15 (or custom range)
 * - 'single': Full range, channels 2-16
 */
export type MPEZoneType = 'lower' | 'upper' | 'single'

/**
 * MPE Zone configuration
 * Defines which channels are allocated for polyphonic notes
 */
export interface MPEZone {
  /** Zone identifier */
  type: MPEZoneType
  /** Manager channel for this zone (global messages) */
  managerChannel: number
  /** First member channel (for notes) */
  firstMemberChannel: number
  /** Last member channel (for notes) */
  lastMemberChannel: number
  /** Pitch bend range in semitones (typically 48 for MPE) */
  pitchBendRange: number
}

/**
 * Default MPE zone configurations
 */
export const DEFAULT_MPE_ZONES: Record<MPEZoneType, MPEZone> = {
  single: {
    type: 'single',
    managerChannel: 1,
    firstMemberChannel: 2,
    lastMemberChannel: 16,
    pitchBendRange: 48
  },
  lower: {
    type: 'lower',
    managerChannel: 1,
    firstMemberChannel: 2,
    lastMemberChannel: 8,
    pitchBendRange: 48
  },
  upper: {
    type: 'upper',
    managerChannel: 16,
    firstMemberChannel: 9,
    lastMemberChannel: 15,
    pitchBendRange: 48
  }
}

// ============================================================================
// MIDI Message Types
// ============================================================================

/**
 * MIDI message types used in MPE
 */
export const MIDI_STATUS = {
  NOTE_OFF: 0x80,
  NOTE_ON: 0x90,
  POLY_PRESSURE: 0xA0,     // Per-note aftertouch (alternative to channel pressure)
  CONTROL_CHANGE: 0xB0,
  PROGRAM_CHANGE: 0xC0,
  CHANNEL_PRESSURE: 0xD0,  // Pressure in MPE
  PITCH_BEND: 0xE0,
  // RPN/NRPN for configuration
  RPN_MSB: 101,
  RPN_LSB: 100,
  DATA_ENTRY_MSB: 6,
  DATA_ENTRY_LSB: 38
} as const

/**
 * MPE-specific CC numbers
 */
export const MPE_CC = {
  /** Slide/Timbre - CC74 */
  SLIDE: 74,
  /** Sound Controller 5 - sometimes used for brightness */
  BRIGHTNESS: 74,
  /** All Notes Off */
  ALL_NOTES_OFF: 123,
  /** Reset All Controllers */
  RESET_ALL: 121
} as const

/**
 * Raw MIDI message (3 bytes for most messages)
 */
export interface MIDIMessage {
  /** Status byte (message type + channel) */
  status: number
  /** First data byte */
  data1: number
  /** Second data byte (optional for some messages) */
  data2?: number
  /** Timestamp in ms (for scheduling) */
  timestamp?: number
}

// ============================================================================
// Channel Allocation
// ============================================================================

/**
 * Allocation strategy for assigning channels to notes
 */
export type ChannelAllocationStrategy =
  | 'round-robin'     // Cycle through channels
  | 'lowest-first'    // Prefer lower channel numbers
  | 'reuse-same-note' // Reuse channel for same MIDI note number

/**
 * Active note tracking for channel allocation
 */
export interface ActiveNote {
  /** Assigned MIDI channel (2-16) */
  channel: number
  /** MIDI note number (0-127) */
  noteNumber: number
  /** Note name for reference */
  noteName: string
  /** Start timestamp */
  startTime: number
  /** Current expression state */
  expression: MPEExpression
}

/**
 * Channel state for allocation tracking
 */
export interface ChannelState {
  /** Channel number (1-16) */
  channel: number
  /** Whether channel is currently in use */
  inUse: boolean
  /** Active note on this channel (if any) */
  activeNote?: ActiveNote
  /** Last used timestamp (for LRU allocation) */
  lastUsed: number
}

// ============================================================================
// Expression Presets
// ============================================================================

/**
 * Common expression presets for natural language control
 * These map subjective terms to MPE parameter values
 */
export interface ExpressionPreset {
  name: string
  description: string
  expression: Partial<MPEExpression>
  /** Optional curve for time-varying expression */
  curve?: Array<{ time: number; expression: Partial<MPEExpression> }>
}

/**
 * Built-in expression presets
 */
export const EXPRESSION_PRESETS: Record<string, ExpressionPreset> = {
  vibrato: {
    name: 'vibrato',
    description: 'Subtle pitch modulation for warmth',
    expression: { pitchBend: 0 },
    curve: [
      { time: 0, expression: { pitchBend: 0 } },
      { time: 0.125, expression: { pitchBend: 0.3 } },
      { time: 0.25, expression: { pitchBend: 0 } },
      { time: 0.375, expression: { pitchBend: -0.3 } },
      { time: 0.5, expression: { pitchBend: 0 } }
    ]
  },
  swell: {
    name: 'swell',
    description: 'Gradual pressure increase then release',
    expression: { pressure: 0 },
    curve: [
      { time: 0, expression: { pressure: 0.3 } },
      { time: 0.5, expression: { pressure: 0.9 } },
      { time: 1, expression: { pressure: 0.3 } }
    ]
  },
  crescendo: {
    name: 'crescendo',
    description: 'Building intensity through pressure',
    expression: { pressure: 0.2 },
    curve: [
      { time: 0, expression: { pressure: 0.2 } },
      { time: 1, expression: { pressure: 1.0 } }
    ]
  },
  decrescendo: {
    name: 'decrescendo',
    description: 'Fading intensity through pressure',
    expression: { pressure: 1.0 },
    curve: [
      { time: 0, expression: { pressure: 1.0 } },
      { time: 1, expression: { pressure: 0.2 } }
    ]
  },
  bright: {
    name: 'bright',
    description: 'High slide value for brighter timbre',
    expression: { slide: 0.9 }
  },
  dark: {
    name: 'dark',
    description: 'Low slide value for darker timbre',
    expression: { slide: 0.2 }
  },
  expressive: {
    name: 'expressive',
    description: 'Full range pressure response',
    expression: { pressure: 0.5 }
  },
  subtle: {
    name: 'subtle',
    description: 'Gentle expression',
    expression: { pressure: 0.3, slide: 0.4 }
  },
  aggressive: {
    name: 'aggressive',
    description: 'High velocity and pressure',
    expression: { pressure: 0.9, strikeVelocity: 0.95 }
  },
  bendUp: {
    name: 'bendUp',
    description: 'Pitch bend up by a whole step',
    expression: { pitchBend: 2 }
  },
  bendDown: {
    name: 'bendDown',
    description: 'Pitch bend down by a whole step',
    expression: { pitchBend: -2 }
  },
  slideIn: {
    name: 'slideIn',
    description: 'Slide into note from below',
    expression: { pitchBend: -12 },
    curve: [
      { time: 0, expression: { pitchBend: -12 } },
      { time: 0.125, expression: { pitchBend: 0 } }
    ]
  },
  slideOut: {
    name: 'slideOut',
    description: 'Slide out of note downward',
    expression: { pitchBend: 0 },
    curve: [
      { time: 0.875, expression: { pitchBend: 0 } },
      { time: 1, expression: { pitchBend: -12 } }
    ]
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert note name to MIDI note number
 * @param noteName Note name like "C4", "D#5", "Bb3"
 * @returns MIDI note number (0-127)
 */
export function noteNameToMIDI(noteName: string): number {
  const noteMap: Record<string, number> = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3,
    'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8,
    'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11
  }

  const match = noteName.match(/^([A-Ga-g][#b]?)(-?\d+)$/)
  if (!match) {
    throw new Error(`Invalid note name: ${noteName}`)
  }

  const [, note, octaveStr] = match
  const octave = parseInt(octaveStr, 10)
  const semitone = noteMap[note.charAt(0).toUpperCase() + note.slice(1)]

  if (semitone === undefined) {
    throw new Error(`Invalid note: ${note}`)
  }

  return (octave + 1) * 12 + semitone
}

/**
 * Convert MIDI note number to note name
 * @param midiNote MIDI note number (0-127)
 * @returns Note name like "C4"
 */
export function midiToNoteName(midiNote: number): string {
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const octave = Math.floor(midiNote / 12) - 1
  const semitone = midiNote % 12
  return `${noteNames[semitone]}${octave}`
}

/**
 * Clamp a value to a range
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Convert normalized (0-1) to 7-bit MIDI value (0-127)
 */
export function normalizedTo7Bit(value: number): number {
  return Math.round(clamp(value, 0, 1) * 127)
}

/**
 * Convert normalized (0-1) to 14-bit MIDI value (0-16383)
 * Center (0.5) = 8192
 */
export function normalizedTo14Bit(value: number): number {
  return Math.round(clamp(value, 0, 1) * 16383)
}

/**
 * Convert pitch bend in semitones to 14-bit value
 * @param semitones Pitch bend in semitones
 * @param range Pitch bend range (typically 48 for MPE)
 */
export function pitchBendTo14Bit(semitones: number, range: number = 48): number {
  const normalized = (semitones / range + 1) / 2  // Map to 0-1
  return normalizedTo14Bit(normalized)
}

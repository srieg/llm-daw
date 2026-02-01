/**
 * MPE (MIDI Polyphonic Expression) Module
 *
 * Provides per-note expression control for expressive performances.
 *
 * @example Basic usage:
 * ```typescript
 * import { mpeEngine, MPENote } from './mpe'
 *
 * // Play a note with vibrato expression
 * mpeEngine.noteOn('note-1', 'C4', 0.8, {
 *   pitchBend: 0,
 *   pressure: 0.5,
 *   slide: 0.7
 * })
 *
 * // Update expression in real-time
 * mpeEngine.updateExpression('note-1', { pressure: 0.9 })
 *
 * // Apply a preset
 * mpeEngine.applyPreset('note-1', 'vibrato')
 *
 * // End the note
 * mpeEngine.noteOff('note-1')
 * ```
 */

// Types
export type {
  MPEExpression,
  MPEExpressionCurve,
  MPENote,
  MPEZone,
  MPEZoneType,
  ChannelAllocationStrategy,
  ChannelState,
  ActiveNote,
  MIDIMessage,
  ExpressionPreset
} from './types'

// Constants
export {
  DEFAULT_MPE_ZONES,
  MIDI_STATUS,
  MPE_CC,
  EXPRESSION_PRESETS
} from './types'

// Utilities
export {
  noteNameToMIDI,
  midiToNoteName,
  clamp,
  normalizedTo7Bit,
  normalizedTo14Bit,
  pitchBendTo14Bit
} from './types'

// Classes
export { MPEZoneManager } from './zone-manager'
export { MPEMessageGenerator } from './message-generator'
export { MPEEngine, mpeEngine } from './mpe-engine'

// LLM Tools
export { mpeTools, getAllTools } from './tools'

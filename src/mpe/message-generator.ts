/**
 * MPE Message Generator
 *
 * Creates raw MIDI byte messages for MPE communication.
 * Outputs can be sent via Web MIDI API to hardware/software synths.
 */

import type { MIDIMessage, MPEExpression, MPEZone } from './types'
import {
  MIDI_STATUS,
  MPE_CC,
  noteNameToMIDI,
  normalizedTo7Bit,
  pitchBendTo14Bit,
  clamp
} from './types'

/**
 * MPE Message Generator
 * Creates properly formatted MIDI messages for MPE
 */
export class MPEMessageGenerator {
  private pitchBendRange: number

  constructor(pitchBendRange: number = 48) {
    this.pitchBendRange = pitchBendRange
  }

  /**
   * Set pitch bend range (affects pitch bend calculations)
   */
  setPitchBendRange(semitones: number): void {
    this.pitchBendRange = semitones
  }

  // ============================================================================
  // Core Note Messages
  // ============================================================================

  /**
   * Create Note On message
   * @param channel MIDI channel (1-16)
   * @param note Note name (e.g., "C4") or MIDI number (0-127)
   * @param velocity Velocity 0-1
   */
  noteOn(channel: number, note: string | number, velocity: number): MIDIMessage {
    const noteNumber = typeof note === 'string' ? noteNameToMIDI(note) : note
    return {
      status: MIDI_STATUS.NOTE_ON | (channel - 1),
      data1: clamp(noteNumber, 0, 127),
      data2: normalizedTo7Bit(velocity)
    }
  }

  /**
   * Create Note Off message
   * @param channel MIDI channel (1-16)
   * @param note Note name or MIDI number
   * @param velocity Release velocity 0-1
   */
  noteOff(channel: number, note: string | number, velocity: number = 0.5): MIDIMessage {
    const noteNumber = typeof note === 'string' ? noteNameToMIDI(note) : note
    return {
      status: MIDI_STATUS.NOTE_OFF | (channel - 1),
      data1: clamp(noteNumber, 0, 127),
      data2: normalizedTo7Bit(velocity)
    }
  }

  // ============================================================================
  // MPE Expression Messages
  // ============================================================================

  /**
   * Create Pitch Bend message
   * @param channel MIDI channel (1-16)
   * @param semitones Pitch bend in semitones (relative to pitch bend range)
   */
  pitchBend(channel: number, semitones: number): MIDIMessage {
    const value14bit = pitchBendTo14Bit(semitones, this.pitchBendRange)
    const lsb = value14bit & 0x7F
    const msb = (value14bit >> 7) & 0x7F

    return {
      status: MIDI_STATUS.PITCH_BEND | (channel - 1),
      data1: lsb,
      data2: msb
    }
  }

  /**
   * Create Channel Pressure (Aftertouch) message
   * Used for per-note pressure in MPE
   * @param channel MIDI channel (1-16)
   * @param pressure Pressure 0-1
   */
  pressure(channel: number, pressure: number): MIDIMessage {
    return {
      status: MIDI_STATUS.CHANNEL_PRESSURE | (channel - 1),
      data1: normalizedTo7Bit(pressure),
      data2: 0 // Not used for channel pressure
    }
  }

  /**
   * Create Polyphonic Aftertouch message
   * Alternative per-note pressure (some synths use this instead)
   * @param channel MIDI channel (1-16)
   * @param note Note name or MIDI number
   * @param pressure Pressure 0-1
   */
  polyPressure(channel: number, note: string | number, pressure: number): MIDIMessage {
    const noteNumber = typeof note === 'string' ? noteNameToMIDI(note) : note
    return {
      status: MIDI_STATUS.POLY_PRESSURE | (channel - 1),
      data1: clamp(noteNumber, 0, 127),
      data2: normalizedTo7Bit(pressure)
    }
  }

  /**
   * Create Slide (CC74) message
   * Controls timbre/brightness in MPE
   * @param channel MIDI channel (1-16)
   * @param value Slide value 0-1
   */
  slide(channel: number, value: number): MIDIMessage {
    return {
      status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
      data1: MPE_CC.SLIDE,
      data2: normalizedTo7Bit(value)
    }
  }

  /**
   * Create CC message
   * @param channel MIDI channel (1-16)
   * @param cc Controller number (0-127)
   * @param value Value 0-1
   */
  controlChange(channel: number, cc: number, value: number): MIDIMessage {
    return {
      status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
      data1: clamp(cc, 0, 127),
      data2: normalizedTo7Bit(value)
    }
  }

  // ============================================================================
  // MPE Expression Bundle
  // ============================================================================

  /**
   * Generate all expression messages for a note
   * Call this before note-on to set initial expression
   * @param channel MIDI channel (1-16)
   * @param expression MPE expression values
   */
  expressionMessages(channel: number, expression: MPEExpression): MIDIMessage[] {
    const messages: MIDIMessage[] = []

    if (expression.pitchBend !== undefined) {
      messages.push(this.pitchBend(channel, expression.pitchBend))
    }

    if (expression.pressure !== undefined) {
      messages.push(this.pressure(channel, expression.pressure))
    }

    if (expression.slide !== undefined) {
      messages.push(this.slide(channel, expression.slide))
    }

    return messages
  }

  /**
   * Generate complete note-on sequence with pre-expression
   * Order: pitch bend → slide → pressure → note on
   * @param channel MIDI channel
   * @param note Note name or MIDI number
   * @param velocity Strike velocity 0-1
   * @param expression Initial expression values
   */
  noteOnWithExpression(
    channel: number,
    note: string | number,
    velocity: number,
    expression: MPEExpression = {}
  ): MIDIMessage[] {
    const messages: MIDIMessage[] = []

    // Pre-note expression (sent before note-on)
    // Order matters: pitch → slide → pressure → note
    if (expression.pitchBend !== undefined) {
      messages.push(this.pitchBend(channel, expression.pitchBend))
    }

    if (expression.slide !== undefined) {
      messages.push(this.slide(channel, expression.slide))
    }

    if (expression.pressure !== undefined) {
      messages.push(this.pressure(channel, expression.pressure))
    }

    // Use strike velocity if provided, otherwise use regular velocity
    const noteVelocity = expression.strikeVelocity ?? velocity
    messages.push(this.noteOn(channel, note, noteVelocity))

    return messages
  }

  /**
   * Generate note-off with optional release expression
   * @param channel MIDI channel
   * @param note Note name or MIDI number
   * @param expression Release expression (for lift velocity)
   */
  noteOffWithExpression(
    channel: number,
    note: string | number,
    expression: MPEExpression = {}
  ): MIDIMessage[] {
    const messages: MIDIMessage[] = []

    const liftVelocity = expression.liftVelocity ?? 0.5
    messages.push(this.noteOff(channel, note, liftVelocity))

    return messages
  }

  // ============================================================================
  // Zone Configuration Messages (RPN)
  // ============================================================================

  /**
   * Generate MPE Configuration Message (MCM)
   * Sent on manager channel to configure the zone
   * @param managerChannel Manager channel (1 for lower, 16 for upper)
   * @param memberChannelCount Number of member channels (0 = disable MPE)
   */
  mpeConfiguration(managerChannel: number, memberChannelCount: number): MIDIMessage[] {
    // RPN 0x0006 = MPE Configuration
    return [
      // RPN MSB = 0
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (managerChannel - 1),
        data1: MIDI_STATUS.RPN_MSB,
        data2: 0
      },
      // RPN LSB = 6
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (managerChannel - 1),
        data1: MIDI_STATUS.RPN_LSB,
        data2: 6
      },
      // Data Entry = member channel count
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (managerChannel - 1),
        data1: MIDI_STATUS.DATA_ENTRY_MSB,
        data2: clamp(memberChannelCount, 0, 15)
      }
    ]
  }

  /**
   * Set Pitch Bend Range via RPN
   * @param channel MIDI channel
   * @param semitones Range in semitones (typically 48 for MPE)
   */
  pitchBendRangeRPN(channel: number, semitones: number): MIDIMessage[] {
    // RPN 0x0000 = Pitch Bend Sensitivity
    const wholeSemitones = Math.floor(semitones)
    const cents = Math.round((semitones - wholeSemitones) * 100)

    return [
      // RPN MSB = 0
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
        data1: MIDI_STATUS.RPN_MSB,
        data2: 0
      },
      // RPN LSB = 0
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
        data1: MIDI_STATUS.RPN_LSB,
        data2: 0
      },
      // Data Entry MSB = semitones
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
        data1: MIDI_STATUS.DATA_ENTRY_MSB,
        data2: clamp(wholeSemitones, 0, 127)
      },
      // Data Entry LSB = cents
      {
        status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
        data1: MIDI_STATUS.DATA_ENTRY_LSB,
        data2: clamp(cents, 0, 127)
      }
    ]
  }

  /**
   * Generate full zone setup messages
   * @param zone MPE zone configuration
   */
  zoneSetup(zone: MPEZone): MIDIMessage[] {
    const messages: MIDIMessage[] = []

    // Calculate member channel count
    const memberCount = zone.lastMemberChannel - zone.firstMemberChannel + 1

    // MPE Configuration Message
    messages.push(...this.mpeConfiguration(zone.managerChannel, memberCount))

    // Set pitch bend range on manager channel (applies to all members)
    messages.push(...this.pitchBendRangeRPN(zone.managerChannel, zone.pitchBendRange))

    return messages
  }

  // ============================================================================
  // Utility Messages
  // ============================================================================

  /**
   * All Notes Off message
   * @param channel MIDI channel (1-16)
   */
  allNotesOff(channel: number): MIDIMessage {
    return {
      status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
      data1: MPE_CC.ALL_NOTES_OFF,
      data2: 0
    }
  }

  /**
   * Reset All Controllers message
   * @param channel MIDI channel (1-16)
   */
  resetAllControllers(channel: number): MIDIMessage {
    return {
      status: MIDI_STATUS.CONTROL_CHANGE | (channel - 1),
      data1: MPE_CC.RESET_ALL,
      data2: 0
    }
  }

  /**
   * Generate panic messages (all notes off on all channels)
   * @param zone MPE zone to panic
   */
  panic(zone: MPEZone): MIDIMessage[] {
    const messages: MIDIMessage[] = []

    // All notes off on each member channel
    for (let ch = zone.firstMemberChannel; ch <= zone.lastMemberChannel; ch++) {
      messages.push(this.allNotesOff(ch))
      messages.push(this.resetAllControllers(ch))
    }

    return messages
  }

  // ============================================================================
  // Message Serialization
  // ============================================================================

  /**
   * Convert MIDI message to Uint8Array for Web MIDI API
   */
  toBytes(message: MIDIMessage): Uint8Array {
    if (message.data2 !== undefined) {
      return new Uint8Array([message.status, message.data1, message.data2])
    } else {
      return new Uint8Array([message.status, message.data1])
    }
  }

  /**
   * Convert multiple messages to byte arrays
   */
  toBytesArray(messages: MIDIMessage[]): Uint8Array[] {
    return messages.map(m => this.toBytes(m))
  }

  /**
   * Add timestamps to messages for scheduling
   * @param messages Messages to timestamp
   * @param startTime Base timestamp in ms
   * @param interval Interval between messages in ms (default 0 = send all at once)
   */
  withTimestamps(
    messages: MIDIMessage[],
    startTime: number,
    interval: number = 0
  ): MIDIMessage[] {
    return messages.map((msg, index) => ({
      ...msg,
      timestamp: startTime + (index * interval)
    }))
  }
}

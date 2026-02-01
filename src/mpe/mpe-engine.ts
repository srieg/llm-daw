/**
 * MPE Engine
 *
 * Integrates MPE with Tone.js audio engine and Web MIDI output.
 * Handles expression automation and real-time parameter modulation.
 */

import * as Tone from 'tone'
import { MPEZoneManager } from './zone-manager'
import { MPEMessageGenerator } from './message-generator'
import type {
  MPENote,
  MPEExpression,
  MPEExpressionCurve,
  MPEZoneType,
  MIDIMessage,
  ExpressionPreset
} from './types'
import { EXPRESSION_PRESETS, noteNameToMIDI } from './types'

interface MPEVoice {
  noteId: string
  channel: number
  synth: Tone.Synth | null
  expressionSignals: {
    pitchBend: Tone.Signal<'cents'>
    filter: Tone.Signal<'frequency'>
    gain: Tone.Signal<'gain'>
  }
  automations: Tone.Part[]
}

interface WebMIDIOutput {
  send: (data: number[] | Uint8Array, timestamp?: number) => void
}

export class MPEEngine {
  private zoneManager: MPEZoneManager
  private messageGenerator: MPEMessageGenerator
  private voices: Map<string, MPEVoice> = new Map()
  private midiOutput: WebMIDIOutput | null = null
  private pitchBendRange: number = 48

  // Expression parameter mappings
  private pressureToFilter: boolean = true   // Pressure controls filter cutoff
  private pressureToVolume: boolean = false  // Pressure controls volume
  private slideToFilter: boolean = true      // Slide controls filter/brightness

  constructor(zoneType: MPEZoneType = 'single') {
    this.zoneManager = new MPEZoneManager(zoneType)
    this.messageGenerator = new MPEMessageGenerator(this.pitchBendRange)
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  /**
   * Set Web MIDI output for external synth control
   */
  setMIDIOutput(output: WebMIDIOutput | null): void {
    this.midiOutput = output

    // If we have an output, send zone configuration
    if (output) {
      const zone = this.zoneManager.getZone()
      const setupMessages = this.messageGenerator.zoneSetup(zone)
      this.sendMIDIMessages(setupMessages)
    }
  }

  /**
   * Configure expression parameter mappings
   */
  setExpressionMapping(options: {
    pressureToFilter?: boolean
    pressureToVolume?: boolean
    slideToFilter?: boolean
  }): void {
    if (options.pressureToFilter !== undefined) {
      this.pressureToFilter = options.pressureToFilter
    }
    if (options.pressureToVolume !== undefined) {
      this.pressureToVolume = options.pressureToVolume
    }
    if (options.slideToFilter !== undefined) {
      this.slideToFilter = options.slideToFilter
    }
  }

  /**
   * Set pitch bend range
   */
  setPitchBendRange(semitones: number): void {
    this.pitchBendRange = semitones
    this.messageGenerator.setPitchBendRange(semitones)
    this.zoneManager.setPitchBendRange(semitones)
  }

  // ============================================================================
  // Note Control
  // ============================================================================

  /**
   * Play an MPE note with expression
   * @param noteId Unique identifier for this note instance
   * @param note Note name (e.g., "C4")
   * @param velocity Velocity 0-1
   * @param expression Initial expression values
   * @param synth Optional Tone.js synth to control
   */
  noteOn(
    noteId: string,
    note: string,
    velocity: number,
    expression: MPEExpression = {},
    synth?: Tone.Synth
  ): number | null {
    // Allocate channel
    const channel = this.zoneManager.allocateChannel(noteId, note, expression)
    if (channel === null) {
      console.warn('MPE: No channels available for note', noteId)
      return null
    }

    // Send MIDI if output available
    if (this.midiOutput) {
      const messages = this.messageGenerator.noteOnWithExpression(
        channel,
        note,
        velocity,
        expression
      )
      this.sendMIDIMessages(messages)
    }

    // Create voice for Tone.js control
    if (synth) {
      const voice = this.createVoice(noteId, channel, synth, expression)
      this.voices.set(noteId, voice)
      this.applyExpressionToSynth(voice, expression)
    }

    return channel
  }

  /**
   * End an MPE note
   * @param noteId Note identifier
   * @param liftVelocity Release velocity 0-1
   */
  noteOff(noteId: string, liftVelocity: number = 0.5): void {
    const activeNote = this.zoneManager.getActiveNote(noteId)
    if (!activeNote) return

    // Send MIDI note off
    if (this.midiOutput) {
      const messages = this.messageGenerator.noteOffWithExpression(
        activeNote.channel,
        activeNote.noteName,
        { liftVelocity }
      )
      this.sendMIDIMessages(messages)
    }

    // Cleanup voice
    const voice = this.voices.get(noteId)
    if (voice) {
      this.disposeVoice(voice)
      this.voices.delete(noteId)
    }

    // Release channel
    this.zoneManager.releaseChannel(noteId)
  }

  /**
   * Update expression for an active note
   * @param noteId Note identifier
   * @param expression New expression values
   */
  updateExpression(noteId: string, expression: Partial<MPEExpression>): void {
    const channel = this.zoneManager.getChannelForNote(noteId)
    if (channel === null) return

    // Update zone manager state
    this.zoneManager.updateExpression(noteId, expression)

    // Send MIDI expression messages
    if (this.midiOutput) {
      const messages = this.messageGenerator.expressionMessages(
        channel,
        expression as MPEExpression
      )
      this.sendMIDIMessages(messages)
    }

    // Update Tone.js voice
    const voice = this.voices.get(noteId)
    if (voice) {
      this.applyExpressionToSynth(voice, expression as MPEExpression)
    }
  }

  /**
   * Apply an expression preset to an active note
   */
  applyPreset(noteId: string, presetName: string): void {
    const preset = EXPRESSION_PRESETS[presetName]
    if (!preset) {
      console.warn('Unknown expression preset:', presetName)
      return
    }

    this.updateExpression(noteId, preset.expression)

    // If preset has a curve, schedule it
    if (preset.curve) {
      this.scheduleExpressionCurve(noteId, preset.curve)
    }
  }

  // ============================================================================
  // Expression Automation
  // ============================================================================

  /**
   * Schedule an expression curve over time
   * @param noteId Note identifier
   * @param curve Array of time-expression pairs
   * @param duration Total duration in bars (for normalizing curve times)
   */
  scheduleExpressionCurve(
    noteId: string,
    curve: MPEExpressionCurve[],
    duration: number = 1
  ): void {
    const voice = this.voices.get(noteId)
    if (!voice) return

    const events = curve.map(point => ({
      time: `${point.time * duration}m`,
      expression: point.expression
    }))

    const part = new Tone.Part((time, value) => {
      this.updateExpression(noteId, value.expression)
    }, events)

    part.start(0)
    voice.automations.push(part)
  }

  // ============================================================================
  // Bulk Operations
  // ============================================================================

  /**
   * Play multiple MPE notes (e.g., a chord with per-note expression)
   */
  playMPENotes(
    notes: MPENote[],
    clipStartTime: number,
    synth?: Tone.PolySynth
  ): void {
    notes.forEach((note, index) => {
      const noteId = `${clipStartTime}-${index}-${note.note}`

      // Schedule note on
      Tone.getTransport().schedule((time) => {
        const singleSynth = synth ? undefined : undefined // TODO: voice allocation
        this.noteOn(noteId, note.note, note.velocity, note.expression, singleSynth)

        // Schedule expression curve if present
        if (note.expressionCurve) {
          this.scheduleExpressionCurve(noteId, note.expressionCurve, note.duration)
        }
      }, `${clipStartTime + note.time}m`)

      // Schedule note off
      Tone.getTransport().schedule((time) => {
        this.noteOff(noteId, note.expression?.liftVelocity)
      }, `${clipStartTime + note.time + note.duration}m`)
    })
  }

  /**
   * Stop all notes (panic)
   */
  panic(): void {
    // Send MIDI panic
    if (this.midiOutput) {
      const zone = this.zoneManager.getZone()
      const messages = this.messageGenerator.panic(zone)
      this.sendMIDIMessages(messages)
    }

    // Dispose all voices
    for (const voice of this.voices.values()) {
      this.disposeVoice(voice)
    }
    this.voices.clear()

    // Release all channels
    this.zoneManager.releaseAllChannels()
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  /**
   * Create a Tone.js voice with expression signals
   */
  private createVoice(
    noteId: string,
    channel: number,
    synth: Tone.Synth,
    expression: MPEExpression
  ): MPEVoice {
    // Create modulation signals
    const pitchBend = new Tone.Signal<'cents'>(0, 'cents')
    const filter = new Tone.Signal<'frequency'>(5000, 'frequency')
    const gain = new Tone.Signal<'gain'>(1, 'gain')

    return {
      noteId,
      channel,
      synth,
      expressionSignals: { pitchBend, filter, gain },
      automations: []
    }
  }

  /**
   * Apply expression to Tone.js synth
   */
  private applyExpressionToSynth(voice: MPEVoice, expression: MPEExpression): void {
    const { synth, expressionSignals } = voice
    if (!synth) return

    // Apply pitch bend (convert semitones to cents)
    if (expression.pitchBend !== undefined) {
      const cents = expression.pitchBend * 100
      expressionSignals.pitchBend.value = cents

      // If synth has detune, apply it
      if ('detune' in synth) {
        (synth as any).detune.value = cents
      }
    }

    // Apply pressure → filter/volume
    if (expression.pressure !== undefined) {
      if (this.pressureToFilter && 'filterEnvelope' in synth) {
        // Map pressure 0-1 to filter freq 200-8000 Hz
        const freq = 200 + (expression.pressure * 7800)
        expressionSignals.filter.value = freq
      }

      if (this.pressureToVolume) {
        expressionSignals.gain.value = 0.5 + (expression.pressure * 0.5)
      }
    }

    // Apply slide → filter/brightness
    if (expression.slide !== undefined && this.slideToFilter) {
      // Map slide 0-1 to filter freq 400-12000 Hz
      const freq = 400 + (expression.slide * 11600)
      expressionSignals.filter.value = freq
    }
  }

  /**
   * Dispose a voice and its resources
   */
  private disposeVoice(voice: MPEVoice): void {
    voice.automations.forEach(part => part.dispose())
    voice.expressionSignals.pitchBend.dispose()
    voice.expressionSignals.filter.dispose()
    voice.expressionSignals.gain.dispose()
  }

  /**
   * Send MIDI messages to output
   */
  private sendMIDIMessages(messages: MIDIMessage[]): void {
    if (!this.midiOutput) return

    const now = performance.now()

    for (const msg of messages) {
      const bytes = this.messageGenerator.toBytes(msg)
      const timestamp = msg.timestamp ?? now
      this.midiOutput.send(Array.from(bytes), timestamp)
    }
  }

  // ============================================================================
  // Status & Debug
  // ============================================================================

  /**
   * Get current MPE engine status
   */
  getStatus(): {
    zoneStats: ReturnType<MPEZoneManager['getStats']>
    activeVoices: number
    midiOutputConnected: boolean
    pitchBendRange: number
  } {
    return {
      zoneStats: this.zoneManager.getStats(),
      activeVoices: this.voices.size,
      midiOutputConnected: this.midiOutput !== null,
      pitchBendRange: this.pitchBendRange
    }
  }

  /**
   * Get all expression presets
   */
  getPresets(): Record<string, ExpressionPreset> {
    return { ...EXPRESSION_PRESETS }
  }
}

// Singleton instance
export const mpeEngine = new MPEEngine()

/**
 * MPE Zone Manager
 *
 * Handles channel allocation and zone configuration for MPE.
 * Each note gets its own channel for independent expression control.
 */

import type {
  MPEZone,
  MPEZoneType,
  ChannelAllocationStrategy,
  ChannelState,
  ActiveNote,
  MPEExpression
} from './types'
import { DEFAULT_MPE_ZONES, noteNameToMIDI } from './types'

export class MPEZoneManager {
  private zone: MPEZone
  private channelStates: Map<number, ChannelState> = new Map()
  private activeNotes: Map<string, ActiveNote> = new Map() // key: noteId
  private strategy: ChannelAllocationStrategy
  private roundRobinIndex: number = 0

  constructor(
    zoneType: MPEZoneType = 'single',
    strategy: ChannelAllocationStrategy = 'round-robin'
  ) {
    this.zone = { ...DEFAULT_MPE_ZONES[zoneType] }
    this.strategy = strategy
    this.initializeChannels()
  }

  /**
   * Initialize channel states for the zone
   */
  private initializeChannels(): void {
    this.channelStates.clear()

    for (let ch = this.zone.firstMemberChannel; ch <= this.zone.lastMemberChannel; ch++) {
      this.channelStates.set(ch, {
        channel: ch,
        inUse: false,
        lastUsed: 0
      })
    }
  }

  /**
   * Get zone configuration
   */
  getZone(): MPEZone {
    return { ...this.zone }
  }

  /**
   * Set pitch bend range for the zone
   * @param semitones Pitch bend range in semitones (typically 48 for MPE)
   */
  setPitchBendRange(semitones: number): void {
    this.zone.pitchBendRange = semitones
  }

  /**
   * Get number of available channels
   */
  getAvailableChannelCount(): number {
    let count = 0
    this.channelStates.forEach(state => {
      if (!state.inUse) count++
    })
    return count
  }

  /**
   * Get total number of member channels
   */
  getTotalChannels(): number {
    return this.zone.lastMemberChannel - this.zone.firstMemberChannel + 1
  }

  /**
   * Allocate a channel for a new note
   * @param noteId Unique identifier for the note
   * @param noteName Note name (e.g., "C4")
   * @param expression Initial expression values
   * @returns Allocated channel number, or null if no channels available
   */
  allocateChannel(
    noteId: string,
    noteName: string,
    expression: MPEExpression = {}
  ): number | null {
    // Check if note already has a channel
    const existing = this.activeNotes.get(noteId)
    if (existing) {
      return existing.channel
    }

    const noteNumber = noteNameToMIDI(noteName)
    let channel: number | null = null

    switch (this.strategy) {
      case 'round-robin':
        channel = this.allocateRoundRobin()
        break

      case 'lowest-first':
        channel = this.allocateLowestFirst()
        break

      case 'reuse-same-note':
        channel = this.allocateSameNote(noteNumber) ?? this.allocateLowestFirst()
        break
    }

    if (channel !== null) {
      const now = Date.now()
      const activeNote: ActiveNote = {
        channel,
        noteNumber,
        noteName,
        startTime: now,
        expression: { ...expression }
      }

      this.activeNotes.set(noteId, activeNote)

      const channelState = this.channelStates.get(channel)!
      channelState.inUse = true
      channelState.activeNote = activeNote
      channelState.lastUsed = now
    }

    return channel
  }

  /**
   * Round-robin channel allocation
   */
  private allocateRoundRobin(): number | null {
    const totalChannels = this.getTotalChannels()
    const startIndex = this.roundRobinIndex

    for (let i = 0; i < totalChannels; i++) {
      const channel = this.zone.firstMemberChannel +
        ((startIndex + i) % totalChannels)

      const state = this.channelStates.get(channel)
      if (state && !state.inUse) {
        this.roundRobinIndex = (startIndex + i + 1) % totalChannels
        return channel
      }
    }

    // No free channels - steal least recently used
    return this.stealLRUChannel()
  }

  /**
   * Lowest-first channel allocation
   */
  private allocateLowestFirst(): number | null {
    for (let ch = this.zone.firstMemberChannel; ch <= this.zone.lastMemberChannel; ch++) {
      const state = this.channelStates.get(ch)
      if (state && !state.inUse) {
        return ch
      }
    }

    // No free channels - steal least recently used
    return this.stealLRUChannel()
  }

  /**
   * Try to reuse channel with same MIDI note number
   */
  private allocateSameNote(noteNumber: number): number | null {
    for (const [channel, state] of this.channelStates) {
      if (!state.inUse && state.activeNote?.noteNumber === noteNumber) {
        return channel
      }
    }
    return null
  }

  /**
   * Steal the least recently used channel
   */
  private stealLRUChannel(): number | null {
    let oldestChannel: number | null = null
    let oldestTime = Infinity

    for (const [channel, state] of this.channelStates) {
      if (state.lastUsed < oldestTime) {
        oldestTime = state.lastUsed
        oldestChannel = channel
      }
    }

    if (oldestChannel !== null) {
      // Release the stolen channel's note first
      const state = this.channelStates.get(oldestChannel)
      if (state?.activeNote) {
        // Find and remove the note that was using this channel
        for (const [noteId, note] of this.activeNotes) {
          if (note.channel === oldestChannel) {
            this.activeNotes.delete(noteId)
            break
          }
        }
      }
    }

    return oldestChannel
  }

  /**
   * Release a channel when note ends
   * @param noteId Unique identifier for the note
   * @returns The released channel number, or null if note wasn't found
   */
  releaseChannel(noteId: string): number | null {
    const activeNote = this.activeNotes.get(noteId)
    if (!activeNote) {
      return null
    }

    const channel = activeNote.channel
    const channelState = this.channelStates.get(channel)

    if (channelState) {
      channelState.inUse = false
      channelState.activeNote = undefined
      channelState.lastUsed = Date.now()
    }

    this.activeNotes.delete(noteId)
    return channel
  }

  /**
   * Update expression for an active note
   * @param noteId Unique identifier for the note
   * @param expression New expression values (merged with existing)
   */
  updateExpression(noteId: string, expression: Partial<MPEExpression>): void {
    const activeNote = this.activeNotes.get(noteId)
    if (activeNote) {
      activeNote.expression = {
        ...activeNote.expression,
        ...expression
      }
    }
  }

  /**
   * Get active note by ID
   */
  getActiveNote(noteId: string): ActiveNote | undefined {
    return this.activeNotes.get(noteId)
  }

  /**
   * Get all active notes
   */
  getAllActiveNotes(): ActiveNote[] {
    return Array.from(this.activeNotes.values())
  }

  /**
   * Get active note count
   */
  getActiveNoteCount(): number {
    return this.activeNotes.size
  }

  /**
   * Get channel for a note ID
   */
  getChannelForNote(noteId: string): number | null {
    return this.activeNotes.get(noteId)?.channel ?? null
  }

  /**
   * Release all channels (panic/all notes off)
   */
  releaseAllChannels(): void {
    this.activeNotes.clear()

    for (const state of this.channelStates.values()) {
      state.inUse = false
      state.activeNote = undefined
    }
  }

  /**
   * Get manager channel for global messages
   */
  getManagerChannel(): number {
    return this.zone.managerChannel
  }

  /**
   * Check if a channel is a member channel (not manager)
   */
  isMemberChannel(channel: number): boolean {
    return channel >= this.zone.firstMemberChannel &&
           channel <= this.zone.lastMemberChannel
  }

  /**
   * Get zone statistics
   */
  getStats(): {
    totalChannels: number
    availableChannels: number
    activeNotes: number
    pitchBendRange: number
    zoneType: MPEZoneType
  } {
    return {
      totalChannels: this.getTotalChannels(),
      availableChannels: this.getAvailableChannelCount(),
      activeNotes: this.activeNotes.size,
      pitchBendRange: this.zone.pitchBendRange,
      zoneType: this.zone.type
    }
  }
}

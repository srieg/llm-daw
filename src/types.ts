// Core types for the LLM-controllable DAW

export interface Note {
  note: string      // e.g. "C4", "D#5"
  time: number      // Start time in bars
  duration: number  // Duration in bars (e.g. 0.25 for quarter note)
  velocity: number  // 0-1
}

export interface Clip {
  id: string
  start: number     // Start position in bars
  duration: number  // Length in bars
  notes?: Note[]    // MIDI notes (for instrument tracks)
}

export interface Effect {
  id: string
  type: 'reverb' | 'delay' | 'eq' | 'compressor' | 'distortion' | 'filter'
  enabled: boolean
  params: Record<string, any>
}

export type InstrumentType = 'synth' | 'sampler' | 'drums'

export interface Track {
  id: string
  name: string
  type: 'instrument' | 'audio'
  instrument?: InstrumentType
  volume: number    // -60 to 6 dB
  pan: number       // -1 to 1
  mute: boolean
  solo: boolean
  clips: Clip[]
  effects: Effect[]
}

export interface DAWState {
  tracks: Record<string, Track>
  tempo: number           // BPM
  timeSignature: [number, number]  // e.g. [4, 4]
  playing: boolean
  position: number        // Current playback position in bars
  loopStart: number | null
  loopEnd: number | null
}

export interface Action {
  id: string
  type: string
  timestamp: number
  description: string
  llmGenerated: boolean
}

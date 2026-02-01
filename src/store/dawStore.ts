import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { DAWState, Track, Note, Clip, InstrumentType } from '../types'
import { audioEngine } from '../engine/AudioEngine'

interface DAWActions {
  // Initialization
  initAudio: () => Promise<void>

  // Track management
  createTrack: (name: string, instrument?: InstrumentType) => string
  deleteTrack: (id: string) => void
  renameTrack: (id: string, name: string) => void

  // Mixer
  setVolume: (id: string, db: number) => void
  setPan: (id: string, pan: number) => void
  setMute: (id: string, muted: boolean) => void
  setSolo: (id: string, solo: boolean) => void

  // Clips and MIDI
  createClip: (trackId: string, start: number, duration: number) => string
  addNotesToClip: (trackId: string, clipId: string, notes: Note[]) => void
  deleteClip: (trackId: string, clipId: string) => void

  // Effects
  addEffect: (trackId: string, effectType: string, params?: any) => void
  removeEffect: (trackId: string, effectId: string) => void

  // Transport
  play: () => void
  pause: () => void
  stop: () => void
  setTempo: (bpm: number) => void
  setTimeSignature: (numerator: number, denominator: number) => void

  // State queries
  getState: () => DAWState
  getTrack: (id: string) => Track | undefined
}

interface DAWStore extends DAWState {
  actions: DAWActions
}

const initialState: DAWState = {
  tracks: {},
  tempo: 120,
  timeSignature: [4, 4],
  playing: false,
  position: 0,
  loopStart: null,
  loopEnd: null
}

export const useDAW = create<DAWStore>((set, get) => ({
  ...initialState,

  actions: {
    initAudio: async () => {
      await audioEngine.init()
    },

    createTrack: (name: string, instrument?: InstrumentType) => {
      const id = nanoid()

      // Create audio engine track
      audioEngine.createTrack(id, instrument)

      // Update state
      const newTrack: Track = {
        id,
        name,
        type: 'instrument',
        instrument,
        volume: -6,
        pan: 0,
        mute: false,
        solo: false,
        clips: [],
        effects: []
      }

      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: newTrack
        }
      }))

      return id
    },

    deleteTrack: (id: string) => {
      audioEngine.deleteTrack(id)

      set(state => {
        const { [id]: removed, ...remaining } = state.tracks
        return { tracks: remaining }
      })
    },

    renameTrack: (id: string, name: string) => {
      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: { ...state.tracks[id], name }
        }
      }))
    },

    setVolume: (id: string, db: number) => {
      // Clamp between -60 and 6 dB
      const clampedDb = Math.max(-60, Math.min(6, db))

      audioEngine.setVolume(id, clampedDb)

      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: { ...state.tracks[id], volume: clampedDb }
        }
      }))
    },

    setPan: (id: string, pan: number) => {
      // Clamp between -1 and 1
      const clampedPan = Math.max(-1, Math.min(1, pan))

      audioEngine.setPan(id, clampedPan)

      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: { ...state.tracks[id], pan: clampedPan }
        }
      }))
    },

    setMute: (id: string, muted: boolean) => {
      audioEngine.setMute(id, muted)

      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: { ...state.tracks[id], mute: muted }
        }
      }))
    },

    setSolo: (id: string, solo: boolean) => {
      audioEngine.setSolo(id, solo)

      set(state => ({
        tracks: {
          ...state.tracks,
          [id]: { ...state.tracks[id], solo }
        }
      }))
    },

    createClip: (trackId: string, start: number, duration: number) => {
      const clipId = nanoid()

      const newClip: Clip = {
        id: clipId,
        start,
        duration,
        notes: []
      }

      set(state => ({
        tracks: {
          ...state.tracks,
          [trackId]: {
            ...state.tracks[trackId],
            clips: [...state.tracks[trackId].clips, newClip]
          }
        }
      }))

      return clipId
    },

    addNotesToClip: (trackId: string, clipId: string, notes: Note[]) => {
      set(state => {
        const track = state.tracks[trackId]
        const clipIndex = track.clips.findIndex(c => c.id === clipId)

        if (clipIndex === -1) return state

        const clip = track.clips[clipIndex]
        const updatedClip = {
          ...clip,
          notes: [...(clip.notes || []), ...notes]
        }

        const updatedClips = [...track.clips]
        updatedClips[clipIndex] = updatedClip

        // Schedule notes in audio engine
        audioEngine.scheduleNotes(trackId, clipId, updatedClip.notes || [], clip.start)

        return {
          tracks: {
            ...state.tracks,
            [trackId]: {
              ...track,
              clips: updatedClips
            }
          }
        }
      })
    },

    deleteClip: (trackId: string, clipId: string) => {
      audioEngine.clearClip(trackId, clipId)

      set(state => ({
        tracks: {
          ...state.tracks,
          [trackId]: {
            ...state.tracks[trackId],
            clips: state.tracks[trackId].clips.filter(c => c.id !== clipId)
          }
        }
      }))
    },

    addEffect: (trackId: string, effectType: string, params: any = {}) => {
      const effectId = nanoid()

      audioEngine.addEffect(trackId, effectId, effectType, params)

      set(state => ({
        tracks: {
          ...state.tracks,
          [trackId]: {
            ...state.tracks[trackId],
            effects: [
              ...state.tracks[trackId].effects,
              {
                id: effectId,
                type: effectType as any,
                enabled: true,
                params
              }
            ]
          }
        }
      }))
    },

    removeEffect: (trackId: string, effectId: string) => {
      audioEngine.removeEffect(trackId, effectId)

      set(state => ({
        tracks: {
          ...state.tracks,
          [trackId]: {
            ...state.tracks[trackId],
            effects: state.tracks[trackId].effects.filter(e => e.id !== effectId)
          }
        }
      }))
    },

    play: () => {
      audioEngine.play()
      set({ playing: true })
    },

    pause: () => {
      audioEngine.pause()
      set({ playing: false })
    },

    stop: () => {
      audioEngine.stop()
      set({ playing: false, position: 0 })
    },

    setTempo: (bpm: number) => {
      const clampedBpm = Math.max(40, Math.min(240, bpm))
      audioEngine.setTempo(clampedBpm)
      set({ tempo: clampedBpm })
    },

    setTimeSignature: (numerator: number, denominator: number) => {
      audioEngine.setTimeSignature(numerator, denominator)
      set({ timeSignature: [numerator, denominator] })
    },

    getState: () => get(),

    getTrack: (id: string) => get().tracks[id]
  }
}))

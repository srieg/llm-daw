/**
 * Bridge-Aware DAW Store
 * Wraps DAW actions to route through bridge when in Reaper mode
 * Provides unified interface regardless of mode
 */

import { create } from 'zustand'
import { useDAW } from './dawStore'
import { useBridge } from './bridgeStore'
import { BridgeClient } from '../services/bridgeClient'
import type { DAWState, Track, Note, InstrumentType } from '../types'

interface BridgeDAWActions {
  // Initialization
  initAudio: () => Promise<void>

  // Track management
  createTrack: (name: string, instrument?: InstrumentType) => Promise<string>
  deleteTrack: (id: string) => Promise<void>
  renameTrack: (id: string, name: string) => Promise<void>

  // Mixer
  setVolume: (id: string, db: number) => Promise<void>
  setPan: (id: string, pan: number) => Promise<void>
  setMute: (id: string, muted: boolean) => Promise<void>
  setSolo: (id: string, solo: boolean) => Promise<void>

  // Clips and MIDI
  createClip: (trackId: string, start: number, duration: number) => Promise<string>
  addNotesToClip: (trackId: string, clipId: string, notes: Note[]) => Promise<void>
  deleteClip: (trackId: string, clipId: string) => Promise<void>

  // Effects
  addEffect: (trackId: string, effectType: string, params?: any) => Promise<void>
  removeEffect: (trackId: string, effectId: string) => Promise<void>

  // Transport
  play: () => Promise<void>
  pause: () => Promise<void>
  stop: () => Promise<void>
  setTempo: (bpm: number) => Promise<void>
  setTimeSignature: (numerator: number, denominator: number) => Promise<void>

  // State queries
  getState: () => DAWState
  getTrack: (id: string) => Track | undefined

  // Helper to check if using bridge
  isUsingBridge: () => boolean
}

interface BridgeDAWStore {
  actions: BridgeDAWActions
}

/**
 * Execute action through appropriate backend (web or bridge)
 */
async function executeAction<T>(
  actionName: string,
  webAction: () => T,
  bridgeAction: () => Promise<T>
): Promise<T> {
  const bridgeState = useBridge.getState()

  // Use bridge if in Reaper mode and connected
  if (bridgeState.mode === 'reaper' && bridgeState.connected && bridgeState.bridgeClient) {
    try {
      return await bridgeAction()
    } catch (error) {
      console.error(`Bridge action failed: ${actionName}`, error)
      throw new Error(`Bridge action failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  // Otherwise use local web audio
  return webAction()
}

/**
 * Convert DAW actions to bridge tool calls
 */
async function executeViaBridge(bridgeClient: BridgeClient, toolName: string, args: any): Promise<any> {
  return await bridgeClient.executeTool(toolName, args)
}

export const useBridgeDAW = create<BridgeDAWStore>(() => ({
  actions: {
    initAudio: async () => {
      const dawActions = useDAW.getState().actions
      const bridgeState = useBridge.getState()

      if (bridgeState.mode === 'reaper' && !bridgeState.connected) {
        // In Reaper mode but not connected - try to connect
        try {
          await bridgeState.actions.connect()
        } catch (error) {
          console.error('Failed to connect to bridge:', error)
          throw error
        }
      }

      // Always init web audio engine (for web-only mode or as fallback)
      if (bridgeState.mode === 'web-only') {
        await dawActions.initAudio()
      }
    },

    createTrack: async (name: string, instrument?: InstrumentType) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'createTrack',
        () => dawActions.createTrack(name, instrument),
        async () => {
          const result = await executeViaBridge(bridgeClient!, 'reaper_create_track', {
            name,
            instrument: instrument || 'synth'
          })
          return result.trackId || result.id
        }
      )
    },

    deleteTrack: async (id: string) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'deleteTrack',
        () => dawActions.deleteTrack(id),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_delete_track', { trackId: id })
        }
      )
    },

    renameTrack: async (id: string, name: string) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'renameTrack',
        () => dawActions.renameTrack(id, name),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_rename_track', { trackId: id, name })
        }
      )
    },

    setVolume: async (id: string, db: number) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setVolume',
        () => dawActions.setVolume(id, db),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_track_volume', { trackId: id, db })
        }
      )
    },

    setPan: async (id: string, pan: number) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setPan',
        () => dawActions.setPan(id, pan),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_track_pan', { trackId: id, pan })
        }
      )
    },

    setMute: async (id: string, muted: boolean) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setMute',
        () => dawActions.setMute(id, muted),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_track_mute', { trackId: id, muted })
        }
      )
    },

    setSolo: async (id: string, solo: boolean) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setSolo',
        () => dawActions.setSolo(id, solo),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_track_solo', { trackId: id, solo })
        }
      )
    },

    createClip: async (trackId: string, start: number, duration: number) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'createClip',
        () => dawActions.createClip(trackId, start, duration),
        async () => {
          const result = await executeViaBridge(bridgeClient!, 'reaper_create_midi_item', {
            trackId,
            start,
            duration
          })
          return result.itemId || result.clipId
        }
      )
    },

    addNotesToClip: async (trackId: string, clipId: string, notes: Note[]) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'addNotesToClip',
        () => dawActions.addNotesToClip(trackId, clipId, notes),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_add_midi_notes', {
            trackId,
            itemId: clipId,
            notes
          })
        }
      )
    },

    deleteClip: async (trackId: string, clipId: string) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'deleteClip',
        () => dawActions.deleteClip(trackId, clipId),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_delete_item', {
            trackId,
            itemId: clipId
          })
        }
      )
    },

    addEffect: async (trackId: string, effectType: string, params: any = {}) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'addEffect',
        () => dawActions.addEffect(trackId, effectType, params),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_add_fx', {
            trackId,
            fxName: effectType,
            params
          })
        }
      )
    },

    removeEffect: async (trackId: string, effectId: string) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'removeEffect',
        () => dawActions.removeEffect(trackId, effectId),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_remove_fx', {
            trackId,
            fxId: effectId
          })
        }
      )
    },

    play: async () => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'play',
        () => dawActions.play(),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_play', {})
        }
      )
    },

    pause: async () => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'pause',
        () => dawActions.pause(),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_pause', {})
        }
      )
    },

    stop: async () => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'stop',
        () => dawActions.stop(),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_stop', {})
        }
      )
    },

    setTempo: async (bpm: number) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setTempo',
        () => dawActions.setTempo(bpm),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_tempo', { bpm })
        }
      )
    },

    setTimeSignature: async (numerator: number, denominator: number) => {
      const dawActions = useDAW.getState().actions
      const bridgeClient = useBridge.getState().bridgeClient

      return executeAction(
        'setTimeSignature',
        () => dawActions.setTimeSignature(numerator, denominator),
        async () => {
          await executeViaBridge(bridgeClient!, 'reaper_set_time_signature', {
            numerator,
            denominator
          })
        }
      )
    },

    getState: () => {
      return useDAW.getState()
    },

    getTrack: (id: string) => {
      return useDAW.getState().tracks[id]
    },

    isUsingBridge: () => {
      const bridgeState = useBridge.getState()
      return bridgeState.mode === 'reaper' && bridgeState.connected
    }
  }
}))

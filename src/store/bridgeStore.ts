/**
 * Bridge Store
 * Manages bridge connection state and mode switching between web-only and Reaper
 */

import { create } from 'zustand'
import { BridgeClient, getBridgeClient } from '../services/bridgeClient'
import type { BridgeMode, BridgeConnectionState } from '../services/bridgeClient'

interface BridgeStore extends BridgeConnectionState {
  bridgeClient: BridgeClient | null

  actions: {
    // Connection management
    setMode: (mode: BridgeMode) => void
    connect: () => Promise<void>
    disconnect: () => void

    // State updates
    updateConnectionState: (connected: boolean) => void
    setError: (error: string | null) => void

    // Bridge info
    updateServerInfo: (info: BridgeConnectionState['serverInfo']) => void
    checkConnection: () => Promise<void>
  }
}

export const useBridge = create<BridgeStore>((set, get) => ({
  // Initial state
  mode: 'web-only',
  connected: false,
  connecting: false,
  error: null,
  clientId: null,
  serverInfo: null,
  bridgeClient: null,

  actions: {
    /**
     * Set DAW mode (web-only or reaper)
     */
    setMode: async (mode: BridgeMode) => {
      const state = get()

      // If switching to web-only, disconnect bridge
      if (mode === 'web-only' && state.connected) {
        state.actions.disconnect()
      }

      set({ mode, error: null })

      // Save preference
      localStorage.setItem('daw_mode', mode)
    },

    /**
     * Connect to bridge server
     */
    connect: async () => {
      const state = get()

      if (state.mode === 'web-only') {
        throw new Error('Cannot connect in web-only mode')
      }

      if (state.connected || state.connecting) {
        console.log('Already connected or connecting')
        return
      }

      set({ connecting: true, error: null })

      try {
        // Get or create bridge client
        let client = state.bridgeClient
        if (!client) {
          const bridgeUrl = localStorage.getItem('bridge_url') || 'ws://localhost:3002'
          client = getBridgeClient(bridgeUrl)

          // Set up connection state callback
          client.onConnectionStateChange((connected) => {
            set({ connected })
          })

          // Set up error callback
          client.onErrorCallback((error) => {
            set({ error: error.message })
          })

          set({ bridgeClient: client })
        }

        // Connect
        await client.connect()

        // Get client ID and server info
        const pingResponse = await client.ping()

        set({
          connected: true,
          connecting: false,
          clientId: client.clientId,
          serverInfo: {
            mcpConnected: pingResponse.mcpConnected,
            toolCount: 0, // Will be updated when tools are fetched
            clientCount: pingResponse.clientCount
          }
        })

      } catch (error) {
        console.error('Bridge connection failed:', error)
        set({
          connected: false,
          connecting: false,
          error: error instanceof Error ? error.message : 'Connection failed'
        })
        throw error
      }
    },

    /**
     * Disconnect from bridge server
     */
    disconnect: () => {
      const state = get()

      if (state.bridgeClient) {
        state.bridgeClient.disconnect()
      }

      set({
        connected: false,
        connecting: false,
        error: null,
        clientId: null,
        serverInfo: null
      })
    },

    /**
     * Update connection state
     */
    updateConnectionState: (connected: boolean) => {
      set({ connected })
    },

    /**
     * Set error message
     */
    setError: (error: string | null) => {
      set({ error })
    },

    /**
     * Update server info
     */
    updateServerInfo: (info: BridgeConnectionState['serverInfo']) => {
      set({ serverInfo: info })
    },

    /**
     * Check connection health
     */
    checkConnection: async () => {
      const state = get()

      if (!state.connected || !state.bridgeClient) {
        return
      }

      try {
        const pingResponse = await state.bridgeClient.ping()

        set({
          serverInfo: {
            mcpConnected: pingResponse.mcpConnected,
            toolCount: state.serverInfo?.toolCount || 0,
            clientCount: pingResponse.clientCount
          }
        })
      } catch (error) {
        console.error('Connection check failed:', error)
        set({ error: 'Connection lost' })
      }
    }
  }
}))

/**
 * Initialize bridge store with saved preferences
 */
export function initializeBridgeStore() {
  const savedMode = localStorage.getItem('daw_mode') as BridgeMode | null
  if (savedMode === 'reaper' || savedMode === 'web-only') {
    useBridge.setState({ mode: savedMode })
  }
}

/**
 * Mode Toggle Component
 * Allows switching between Web-only and Reaper modes
 */

import { useState } from 'react'
import { useBridge } from '../store/bridgeStore'
import type { BridgeMode } from '../services/bridgeClient'

interface ModeToggleProps {
  onModeChange?: (mode: BridgeMode) => void
}

export function ModeToggle({ onModeChange }: ModeToggleProps) {
  const mode = useBridge(state => state.mode)
  const connected = useBridge(state => state.connected)
  const connecting = useBridge(state => state.connecting)
  const setMode = useBridge(state => state.actions.setMode)
  const connect = useBridge(state => state.actions.connect)

  const [isChanging, setIsChanging] = useState(false)

  const handleModeChange = async (newMode: BridgeMode) => {
    if (mode === newMode || isChanging) return

    setIsChanging(true)

    try {
      await setMode(newMode)

      // If switching to Reaper mode, attempt connection
      if (newMode === 'reaper') {
        try {
          await connect()
        } catch (error) {
          console.error('Failed to connect after mode change:', error)
        }
      }

      if (onModeChange) {
        onModeChange(newMode)
      }
    } catch (error) {
      console.error('Failed to change mode:', error)
    } finally {
      setIsChanging(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-zinc-300">
        DAW Mode
      </label>

      <div className="flex gap-2">
        {/* Web-only mode */}
        <button
          onClick={() => handleModeChange('web-only')}
          disabled={isChanging}
          className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
            mode === 'web-only'
              ? 'bg-blue-600 text-white'
              : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <div className="flex flex-col items-center gap-1">
            <span>Web Only</span>
            <span className="text-xs opacity-75">Tone.js</span>
          </div>
        </button>

        {/* Reaper mode */}
        <button
          onClick={() => handleModeChange('reaper')}
          disabled={isChanging || connecting}
          className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
            mode === 'reaper'
              ? 'bg-purple-600 text-white'
              : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <span>Reaper</span>
              {mode === 'reaper' && (
                <span className={`w-2 h-2 rounded-full ${
                  connecting ? 'bg-yellow-400 animate-pulse' :
                  connected ? 'bg-green-400' :
                  'bg-red-400'
                }`} />
              )}
            </div>
            <span className="text-xs opacity-75">Bridge + MCP</span>
          </div>
        </button>
      </div>

      {/* Mode description */}
      <p className="text-xs text-zinc-500 mt-1">
        {mode === 'web-only'
          ? 'Using browser-based Tone.js synthesizers. Perfect for quick sketches and experiments.'
          : 'Connected to Reaper via bridge server for professional DAW control with full plugin support.'}
      </p>
    </div>
  )
}

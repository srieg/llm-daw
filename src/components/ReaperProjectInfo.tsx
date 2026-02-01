/**
 * Reaper Project Info Component
 * Shows information about the current Reaper project when in bridge mode
 */

import { useState, useEffect } from 'react'
import { useBridge } from '../store/bridgeStore'

interface ReaperProjectState {
  name: string
  path: string
  trackCount: number
  tempo: number
  playing: boolean
  recording: boolean
  position: number
}

export function ReaperProjectInfo() {
  const mode = useBridge(state => state.mode)
  const connected = useBridge(state => state.connected)
  const bridgeClient = useBridge(state => state.bridgeClient)

  const [projectState, setProjectState] = useState<ReaperProjectState | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Don't show in web-only mode or when disconnected
  if (mode === 'web-only' || !connected) {
    return null
  }

  const fetchProjectState = async () => {
    if (!bridgeClient) return

    setIsLoading(true)
    setError(null)

    try {
      // Call Reaper MCP tool to get project info
      const result = await bridgeClient.executeTool('reaper_get_project_info', {})

      setProjectState({
        name: result.name || 'Untitled',
        path: result.path || '',
        trackCount: result.trackCount || 0,
        tempo: result.tempo || 120,
        playing: result.playing || false,
        recording: result.recording || false,
        position: result.position || 0
      })
    } catch (err) {
      console.error('Failed to fetch Reaper project info:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch project info')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (connected && bridgeClient) {
      fetchProjectState()

      // Refresh periodically
      const interval = setInterval(fetchProjectState, 5000)
      return () => clearInterval(interval)
    }
  }, [connected, bridgeClient])

  return (
    <div className="px-4 py-3 bg-zinc-900 border-b border-zinc-800">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-zinc-300">
          Reaper Project
        </h3>

        <button
          onClick={fetchProjectState}
          disabled={isLoading}
          className="text-xs text-zinc-400 hover:text-zinc-300 transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {error ? (
        <div className="text-xs text-red-400">
          {error}
        </div>
      ) : projectState ? (
        <div className="space-y-2 text-xs">
          {/* Project name */}
          <div>
            <span className="text-zinc-500">Project:</span>
            <span className="ml-2 text-zinc-200 font-medium">
              {projectState.name}
            </span>
          </div>

          {/* Project stats */}
          <div className="flex gap-4 text-zinc-400">
            <div>
              <span>Tracks:</span>
              <span className="ml-1 text-zinc-300">{projectState.trackCount}</span>
            </div>

            <div>
              <span>Tempo:</span>
              <span className="ml-1 text-zinc-300">{projectState.tempo} BPM</span>
            </div>

            <div>
              <span>Position:</span>
              <span className="ml-1 text-zinc-300">{projectState.position.toFixed(2)}s</span>
            </div>
          </div>

          {/* Transport state */}
          <div className="flex gap-2">
            {projectState.playing && (
              <span className="px-2 py-0.5 bg-green-600/20 text-green-400 rounded text-xs">
                Playing
              </span>
            )}
            {projectState.recording && (
              <span className="px-2 py-0.5 bg-red-600/20 text-red-400 rounded text-xs">
                Recording
              </span>
            )}
          </div>

          {/* Path (if available) */}
          {projectState.path && (
            <div className="text-zinc-600 truncate" title={projectState.path}>
              {projectState.path}
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-zinc-500">
          No project information available
        </div>
      )}
    </div>
  )
}

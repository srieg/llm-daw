/**
 * Connection Status Component
 * Displays bridge connection status and server information
 */

import { useBridge } from '../store/bridgeStore'

export function ConnectionStatus() {
  const mode = useBridge(state => state.mode)
  const connected = useBridge(state => state.connected)
  const connecting = useBridge(state => state.connecting)
  const error = useBridge(state => state.error)
  const serverInfo = useBridge(state => state.serverInfo)

  // Don't show anything in web-only mode
  if (mode === 'web-only') {
    return null
  }

  return (
    <div className="flex items-center gap-3 px-3 py-2 bg-zinc-900 border-b border-zinc-800">
      {/* Connection indicator */}
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${
          connecting ? 'bg-yellow-500 animate-pulse' :
          connected ? 'bg-green-500' :
          error ? 'bg-red-500' :
          'bg-zinc-600'
        }`} />

        <span className="text-sm font-medium">
          {connecting ? 'Connecting...' :
           connected ? 'Reaper Connected' :
           error ? 'Connection Error' :
           'Disconnected'}
        </span>
      </div>

      {/* Server info */}
      {connected && serverInfo && (
        <div className="flex items-center gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-1">
            <span>MCP:</span>
            <span className={serverInfo.mcpConnected ? 'text-green-400' : 'text-red-400'}>
              {serverInfo.mcpConnected ? 'Online' : 'Offline'}
            </span>
          </div>

          {serverInfo.toolCount > 0 && (
            <div className="flex items-center gap-1">
              <span>Tools:</span>
              <span className="text-zinc-300">{serverInfo.toolCount}</span>
            </div>
          )}

          <div className="flex items-center gap-1">
            <span>Clients:</span>
            <span className="text-zinc-300">{serverInfo.clientCount}</span>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="flex-1 text-xs text-red-400 truncate">
          {error}
        </div>
      )}

      {/* Reconnect button */}
      {!connected && !connecting && mode === 'reaper' && (
        <button
          onClick={() => useBridge.getState().actions.connect()}
          className="ml-auto text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-1 rounded transition-colors"
        >
          Reconnect
        </button>
      )}
    </div>
  )
}

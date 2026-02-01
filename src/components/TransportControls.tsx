import { useDAW } from '../store/dawStore'

export function TransportControls() {
  const playing = useDAW(state => state.playing)
  const tempo = useDAW(state => state.tempo)
  const actions = useDAW(state => state.actions)

  return (
    <div className="bg-zinc-900 border-t border-zinc-800 p-4">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            {!playing ? (
              <button
                onClick={() => actions.play()}
                className="bg-green-600 hover:bg-green-700 text-white p-3 rounded-lg transition-colors"
                title="Play"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
            ) : (
              <button
                onClick={() => actions.pause()}
                className="bg-yellow-600 hover:bg-yellow-700 text-white p-3 rounded-lg transition-colors"
                title="Pause"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              </button>
            )}

            <button
              onClick={() => actions.stop()}
              className="bg-red-600 hover:bg-red-700 text-white p-3 rounded-lg transition-colors"
              title="Stop"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h12v12H6z" />
              </svg>
            </button>
          </div>

          <div className="h-8 w-px bg-zinc-700" />

          <div className="flex items-center gap-2">
            <label className="text-sm text-zinc-400">Tempo:</label>
            <input
              type="number"
              min="40"
              max="240"
              value={tempo}
              onChange={(e) => actions.setTempo(parseInt(e.target.value) || 120)}
              className="bg-zinc-800 text-white rounded px-3 py-1 w-20 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm text-zinc-400">BPM</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`px-3 py-1 rounded-full text-sm font-medium ${
            playing ? 'bg-green-900 text-green-300' : 'bg-zinc-800 text-zinc-400'
          }`}>
            {playing ? '▶ Playing' : '⏸ Stopped'}
          </div>
        </div>
      </div>
    </div>
  )
}

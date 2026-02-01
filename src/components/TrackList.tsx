import { useDAW } from '../store/dawStore'

export function TrackList() {
  const tracks = useDAW(state => state.tracks)
  const actions = useDAW(state => state.actions)

  const trackArray = Object.values(tracks)

  return (
    <div className="bg-zinc-900 border-r border-zinc-800 w-64 flex flex-col">
      <div className="p-4 border-b border-zinc-800">
        <h2 className="text-lg font-semibold">Tracks</h2>
      </div>

      <div className="flex-1 overflow-y-auto">
        {trackArray.length === 0 ? (
          <div className="p-4 text-center text-zinc-500">
            No tracks yet. Ask the AI to create some music!
          </div>
        ) : (
          <div className="space-y-2 p-2">
            {trackArray.map(track => (
              <div
                key={track.id}
                className="bg-zinc-800 rounded-lg p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{track.name}</div>
                    <div className="text-xs text-zinc-400 capitalize">
                      {track.instrument || 'Audio'}
                    </div>
                  </div>
                  <button
                    onClick={() => actions.deleteTrack(track.id)}
                    className="text-zinc-400 hover:text-red-400 transition-colors"
                    title="Delete track"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-zinc-400 w-12">Vol</label>
                    <input
                      type="range"
                      min="-60"
                      max="6"
                      step="0.1"
                      value={track.volume}
                      onChange={(e) => actions.setVolume(track.id, parseFloat(e.target.value))}
                      className="flex-1 h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-xs text-zinc-400 w-12 text-right">
                      {track.volume.toFixed(1)}dB
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-zinc-400 w-12">Pan</label>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.01"
                      value={track.pan}
                      onChange={(e) => actions.setPan(track.id, parseFloat(e.target.value))}
                      className="flex-1 h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-xs text-zinc-400 w-12 text-right">
                      {track.pan > 0 ? 'R' : track.pan < 0 ? 'L' : 'C'}
                      {Math.abs(track.pan * 100).toFixed(0)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-1">
                  <button
                    onClick={() => actions.setMute(track.id, !track.mute)}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                      track.mute
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={() => actions.setSolo(track.id, !track.solo)}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                      track.solo
                        ? 'bg-yellow-600 text-white'
                        : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
                    }`}
                  >
                    S
                  </button>
                </div>

                {track.effects.length > 0 && (
                  <div className="text-xs text-zinc-400">
                    Effects: {track.effects.map(e => e.type).join(', ')}
                  </div>
                )}

                {track.clips.length > 0 && (
                  <div className="text-xs text-zinc-400">
                    {track.clips.reduce((sum, clip) => sum + (clip.notes?.length || 0), 0)} notes
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

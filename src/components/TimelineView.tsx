import { useEffect, useRef, useState, useCallback } from 'react'
import { useDAW } from '../store/dawStore'
import { useBridge } from '../store/bridgeStore'
import { getBridgeClient } from '../services/bridgeClient'
import type { Track, Clip, Note } from '../types'

// Constants for timeline rendering
const PIXELS_PER_BAR = 120
const TRACK_HEIGHT = 80
const HEADER_HEIGHT = 40
const NOTE_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
]

interface TimelineViewProps {
  className?: string
  onSendMessage?: (message: string) => void
}

const EXAMPLE_PROMPTS = [
  'Create a chill lofi beat with drums and piano',
  'Make a dark techno track',
  'Create a happy melody in C major',
  'Add a sad piano melody'
]

export function TimelineView({ className = '', onSendMessage }: TimelineViewProps) {
  const tracks = useDAW(state => state.tracks)
  const tempo = useDAW(state => state.tempo)
  const playing = useDAW(state => state.playing)
  const position = useDAW(state => state.position)
  const bridgeMode = useBridge(state => state.mode)
  const bridgeConnected = useBridge(state => state.connected)

  const containerRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [scrollX, setScrollX] = useState(0)
  const [playheadPosition, setPlayheadPosition] = useState(0)
  const [reaperTempo, setReaperTempo] = useState<number | null>(null)
  const [reaperPlaying, setReaperPlaying] = useState(false)

  const trackArray = Object.values(tracks)
  const pixelsPerBar = PIXELS_PER_BAR * zoom

  // Use Reaper tempo if connected, otherwise use local tempo
  const displayTempo = (bridgeMode === 'reaper' && bridgeConnected && reaperTempo) ? reaperTempo : tempo

  // Calculate total duration from clips
  const totalBars = Math.max(
    16, // Minimum 16 bars
    ...trackArray.flatMap(track =>
      track.clips.map(clip => clip.start + clip.duration)
    ),
    8
  )

  // Sync with Reaper transport state when in bridge mode
  useEffect(() => {
    if (bridgeMode !== 'reaper' || !bridgeConnected) {
      return
    }

    const bridgeClient = getBridgeClient()
    let isMounted = true

    const syncTransport = async () => {
      if (!isMounted) return
      try {
        const state = await bridgeClient.getTransportState()
        if (!isMounted) return

        setReaperTempo(state.tempo)
        setReaperPlaying(state.playState === 1 || state.playState === 5) // playing or recording

        // Convert seconds to bars (position / secondsPerBar)
        const secondsPerBar = (60 / state.tempo) * 4 // 4 beats per bar at current tempo
        const positionInBars = state.position / secondsPerBar
        setPlayheadPosition(positionInBars)
      } catch (error) {
        console.error('Failed to sync Reaper transport:', error)
      }
    }

    // Initial sync
    syncTransport()

    // Poll every 100ms for smooth playhead updates
    const interval = setInterval(syncTransport, 100)

    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [bridgeMode, bridgeConnected])

  // Update playhead position during local playback (web-only mode)
  useEffect(() => {
    // Skip if in Reaper mode - handled by Reaper sync above
    if (bridgeMode === 'reaper' && bridgeConnected) {
      return
    }

    if (!playing) {
      setPlayheadPosition(position)
      return
    }

    const startTime = Date.now()
    const startPosition = position
    const msPerBar = (60 / tempo) * 4 * 1000 // 4 beats per bar

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime
      const newPosition = startPosition + (elapsed / msPerBar)
      setPlayheadPosition(newPosition)
    }, 16) // ~60fps

    return () => clearInterval(interval)
  }, [playing, position, tempo, bridgeMode, bridgeConnected])

  // Handle zoom with scroll wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      setZoom(prev => Math.min(3, Math.max(0.25, prev * delta)))
    } else {
      setScrollX(prev => Math.max(0, prev + e.deltaX))
    }
  }, [])

  // Convert note to color based on pitch
  const getNoteColor = (note: string): string => {
    const noteIndex = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].indexOf(note[0])
    return NOTE_COLORS[noteIndex % NOTE_COLORS.length]
  }

  // Convert note to vertical position (higher notes = higher position)
  const getNoteY = (note: string): number => {
    const noteName = note.replace(/[0-9]/g, '')
    const octave = parseInt(note.match(/[0-9]+/)?.[0] || '4')
    const noteIndex = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].indexOf(noteName)
    const midiNote = (octave + 1) * 12 + noteIndex
    // Map MIDI note to percentage (C2=36 to C7=96)
    const normalizedY = 1 - ((midiNote - 36) / 60)
    return Math.max(0.1, Math.min(0.9, normalizedY))
  }

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-zinc-950 overflow-hidden ${className}`}
      onWheel={handleWheel}
    >
      {/* Timeline Header with zoom controls */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-zinc-300">Timeline</span>
          <span className="text-xs text-zinc-500">
            {displayTempo} BPM • {trackArray.length} tracks
          </span>
          {bridgeMode === 'reaper' && (
            <span className={`text-xs ${bridgeConnected ? 'text-green-400' : 'text-red-400'}`}>
              {bridgeConnected ? (reaperPlaying ? '▶ Reaper Playing' : '● Reaper') : '○ Reaper Offline'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom(prev => Math.max(0.25, prev / 1.2))}
            className="px-2 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
          >
            −
          </button>
          <span className="text-xs text-zinc-400 w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button
            onClick={() => setZoom(prev => Math.min(3, prev * 1.2))}
            className="px-2 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
          >
            +
          </button>
        </div>
      </div>

      {/* Timeline Content */}
      <div className="flex-1 overflow-auto relative">
        <div
          className="relative"
          style={{
            width: totalBars * pixelsPerBar,
            minWidth: '100%',
            minHeight: trackArray.length * TRACK_HEIGHT + HEADER_HEIGHT
          }}
        >
          {/* Time Ruler */}
          <TimeRuler
            totalBars={totalBars}
            pixelsPerBar={pixelsPerBar}
            scrollX={scrollX}
          />

          {/* Track Lanes */}
          <div style={{ marginTop: HEADER_HEIGHT }}>
            {trackArray.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-zinc-500">
                <div className="text-center max-w-xl">
                  <div className="text-5xl mb-4">🎵</div>
                  <h2 className="text-2xl font-bold text-zinc-200 mb-2">Welcome to LLM DAW</h2>
                  <p className="text-zinc-400 mb-6">
                    Create music using natural language. Describe what you want, and the AI will compose it for you.
                  </p>
                  {onSendMessage && (
                    <div className="space-y-3">
                      <p className="text-sm text-zinc-500 font-medium">Try these examples:</p>
                      <div className="grid grid-cols-2 gap-2">
                        {EXAMPLE_PROMPTS.map((prompt, idx) => (
                          <button
                            key={idx}
                            onClick={() => onSendMessage(prompt)}
                            className="bg-zinc-800 hover:bg-zinc-700 text-left px-4 py-3 rounded-lg transition-colors text-sm text-zinc-300"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              trackArray.map((track, index) => (
                <TrackLane
                  key={track.id}
                  track={track}
                  index={index}
                  pixelsPerBar={pixelsPerBar}
                  getNoteColor={getNoteColor}
                  getNoteY={getNoteY}
                />
              ))
            )}
          </div>

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 pointer-events-none"
            style={{
              left: playheadPosition * pixelsPerBar,
              boxShadow: '0 0 8px rgba(239, 68, 68, 0.5)'
            }}
          >
            <div className="absolute -top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-red-500" />
          </div>
        </div>
      </div>
    </div>
  )
}

// Time Ruler Component
interface TimeRulerProps {
  totalBars: number
  pixelsPerBar: number
  scrollX: number
}

function TimeRuler({ totalBars, pixelsPerBar }: TimeRulerProps) {
  const bars = Array.from({ length: totalBars + 1 }, (_, i) => i)

  return (
    <div
      className="sticky top-0 h-10 bg-zinc-900 border-b border-zinc-700 z-10"
      style={{ width: totalBars * pixelsPerBar }}
    >
      {bars.map(bar => (
        <div
          key={bar}
          className="absolute top-0 h-full border-l border-zinc-700"
          style={{ left: bar * pixelsPerBar }}
        >
          <span className="absolute top-1 left-1 text-xs text-zinc-500">
            {bar + 1}
          </span>
          {/* Beat markers */}
          {pixelsPerBar >= 60 && [1, 2, 3].map(beat => (
            <div
              key={beat}
              className="absolute top-6 h-4 border-l border-zinc-800"
              style={{ left: (beat / 4) * pixelsPerBar }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

// Track Lane Component
interface TrackLaneProps {
  track: Track
  index: number
  pixelsPerBar: number
  getNoteColor: (note: string) => string
  getNoteY: (note: string) => number
}

function TrackLane({ track, index, pixelsPerBar, getNoteColor, getNoteY }: TrackLaneProps) {
  const bgColor = index % 2 === 0 ? 'bg-zinc-900/50' : 'bg-zinc-900/30'

  return (
    <div
      className={`relative ${bgColor} border-b border-zinc-800`}
      style={{ height: TRACK_HEIGHT }}
    >
      {/* Track Label */}
      <div className="absolute left-2 top-2 z-10">
        <div className="text-xs font-medium text-zinc-300 bg-zinc-800/80 px-2 py-0.5 rounded">
          {track.name}
        </div>
      </div>

      {/* Clips */}
      {track.clips.map(clip => (
        <ClipBlock
          key={clip.id}
          clip={clip}
          pixelsPerBar={pixelsPerBar}
          getNoteColor={getNoteColor}
          getNoteY={getNoteY}
          instrument={track.instrument}
        />
      ))}
    </div>
  )
}

// Clip Block Component
interface ClipBlockProps {
  clip: Clip
  pixelsPerBar: number
  getNoteColor: (note: string) => string
  getNoteY: (note: string) => number
  instrument?: string
}

function ClipBlock({ clip, pixelsPerBar, getNoteColor, getNoteY, instrument }: ClipBlockProps) {
  const clipWidth = clip.duration * pixelsPerBar
  const clipLeft = clip.start * pixelsPerBar

  // Determine clip color based on instrument
  const clipColor = instrument === 'drums'
    ? 'from-amber-900/80 to-amber-950/80 border-amber-700/50'
    : instrument === 'sampler'
    ? 'from-emerald-900/80 to-emerald-950/80 border-emerald-700/50'
    : 'from-blue-900/80 to-blue-950/80 border-blue-700/50'

  return (
    <div
      className={`absolute top-4 bottom-2 rounded-md bg-gradient-to-b ${clipColor} border overflow-hidden`}
      style={{
        left: clipLeft,
        width: Math.max(clipWidth, 20)
      }}
    >
      {/* Notes visualization */}
      <div className="relative w-full h-full">
        {clip.notes?.map((note, i) => (
          <NoteBlock
            key={`${clip.id}-${i}`}
            note={note}
            clipStart={clip.start}
            clipDuration={clip.duration}
            pixelsPerBar={pixelsPerBar}
            getNoteColor={getNoteColor}
            getNoteY={getNoteY}
            isDrum={instrument === 'drums'}
          />
        ))}
      </div>

      {/* Clip info */}
      <div className="absolute bottom-0.5 left-1 text-[10px] text-zinc-400/70">
        {clip.notes?.length || 0} notes
      </div>
    </div>
  )
}

// Note Block Component
interface NoteBlockProps {
  note: Note
  clipStart: number
  clipDuration: number
  pixelsPerBar: number
  getNoteColor: (note: string) => string
  getNoteY: (note: string) => number
  isDrum: boolean
}

function NoteBlock({ note, clipStart, clipDuration, getNoteColor, getNoteY, isDrum }: NoteBlockProps) {
  const relativeStart = (note.time - clipStart) / clipDuration
  const relativeDuration = note.duration / clipDuration
  const noteY = getNoteY(note.note)
  const color = getNoteColor(note.note)

  return (
    <div
      className="absolute rounded-sm"
      style={{
        left: `${relativeStart * 100}%`,
        width: isDrum ? '4px' : `${Math.max(relativeDuration * 100, 2)}%`,
        top: `${noteY * 100}%`,
        height: isDrum ? '4px' : '6px',
        backgroundColor: color,
        opacity: 0.7 + (note.velocity * 0.3),
        transform: 'translateY(-50%)'
      }}
      title={`${note.note} - ${note.duration.toFixed(2)} bars`}
    />
  )
}

export default TimelineView

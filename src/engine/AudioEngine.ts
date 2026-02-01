import * as Tone from 'tone'
import type { Note, InstrumentType } from '../types'

interface TrackChannel {
  id: string
  channel: Tone.Channel
  instrument: Tone.PolySynth | Tone.Sampler | Tone.Players | null
  effects: Map<string, Tone.ToneAudioNode>
  parts: Map<string, Tone.Part>
}

class AudioEngine {
  private tracks: Map<string, TrackChannel> = new Map()
  private initialized = false
  private transport: typeof Tone.Transport

  constructor() {
    this.transport = Tone.getTransport()
  }

  async init() {
    if (this.initialized) return

    await Tone.start()
    console.log('Audio engine initialized')
    this.initialized = true
  }

  createTrack(id: string, instrumentType?: InstrumentType) {
    const channel = new Tone.Channel({
      volume: -6,
      pan: 0
    }).toDestination()

    const instrument = instrumentType ? this.createInstrument(instrumentType) : null
    if (instrument) {
      instrument.connect(channel)
    }

    const trackChannel: TrackChannel = {
      id,
      channel,
      instrument,
      effects: new Map(),
      parts: new Map()
    }

    this.tracks.set(id, trackChannel)
    return trackChannel
  }

  private createInstrument(type: InstrumentType): Tone.PolySynth | Tone.Sampler | Tone.Players {
    switch (type) {
      case 'synth':
        return new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'triangle' },
          envelope: {
            attack: 0.005,
            decay: 0.1,
            sustain: 0.3,
            release: 1
          }
        })

      case 'sampler':
        // Simple sampler with basic piano samples
        return new Tone.Sampler({
          urls: {
            C4: 'C4.mp3',
            'D#4': 'Ds4.mp3',
            'F#4': 'Fs4.mp3',
            A4: 'A4.mp3'
          },
          baseUrl: 'https://tonejs.github.io/audio/salamander/'
        })

      case 'drums':
        // Drum machine with kick, snare, hihat
        return new Tone.Players({
          kick: 'https://tonejs.github.io/audio/drum-samples/808/kick.mp3',
          snare: 'https://tonejs.github.io/audio/drum-samples/808/snare.mp3',
          hihat: 'https://tonejs.github.io/audio/drum-samples/808/hihat.mp3',
        })

      default:
        return new Tone.PolySynth(Tone.Synth)
    }
  }

  deleteTrack(id: string) {
    const track = this.tracks.get(id)
    if (!track) return

    // Cleanup
    track.parts.forEach(part => part.dispose())
    track.effects.forEach(effect => effect.dispose())
    track.instrument?.dispose()
    track.channel.dispose()

    this.tracks.delete(id)
  }

  setVolume(id: string, db: number) {
    const track = this.tracks.get(id)
    if (!track) return
    track.channel.volume.value = db
  }

  setPan(id: string, pan: number) {
    const track = this.tracks.get(id)
    if (!track) return
    track.channel.pan.value = pan
  }

  setMute(id: string, muted: boolean) {
    const track = this.tracks.get(id)
    if (!track) return
    track.channel.mute = muted
  }

  setSolo(id: string, solo: boolean) {
    const track = this.tracks.get(id)
    if (!track) return
    track.channel.solo = solo
  }

  // Schedule MIDI notes for a clip
  scheduleNotes(trackId: string, clipId: string, notes: Note[], clipStart: number) {
    const track = this.tracks.get(trackId)
    if (!track || !track.instrument) return

    // Clear existing part for this clip
    const existingPart = track.parts.get(clipId)
    if (existingPart) {
      existingPart.dispose()
    }

    // Create new part
    const events = notes.map(note => ({
      time: `${note.time}m`, // Convert bars to measures
      note: note.note,
      duration: `${note.duration}m`,
      velocity: note.velocity
    }))

    const part = new Tone.Part((time, value) => {
      if (track.instrument instanceof Tone.Players) {
        // For drums, play specific samples
        const drumMap: Record<string, string> = {
          'C1': 'kick',
          'D1': 'snare',
          'F#1': 'hihat'
        }
        const sample = drumMap[value.note] || 'kick'
        ;(track.instrument as Tone.Players).player(sample).start(time)
      } else if (track.instrument instanceof Tone.PolySynth || track.instrument instanceof Tone.Sampler) {
        track.instrument.triggerAttackRelease(
          value.note,
          value.duration,
          time,
          value.velocity
        )
      }
    }, events)

    part.start(`${clipStart}m`)
    part.loop = false
    track.parts.set(clipId, part)
  }

  clearClip(trackId: string, clipId: string) {
    const track = this.tracks.get(trackId)
    if (!track) return

    const part = track.parts.get(clipId)
    if (part) {
      part.dispose()
      track.parts.delete(clipId)
    }
  }

  addEffect(trackId: string, effectId: string, type: string, params: any) {
    const track = this.tracks.get(trackId)
    if (!track) return

    let effect: Tone.ToneAudioNode

    switch (type) {
      case 'reverb':
        effect = new Tone.Reverb({
          decay: params.decay || 2,
          preDelay: params.preDelay || 0.01
        })
        break

      case 'delay':
        effect = new Tone.FeedbackDelay({
          delayTime: params.delayTime || '8n',
          feedback: params.feedback || 0.3,
          wet: params.wet || 0.3
        })
        break

      case 'filter':
        effect = new Tone.Filter({
          frequency: params.frequency || 1000,
          type: params.filterType || 'lowpass'
        })
        break

      case 'distortion':
        effect = new Tone.Distortion({
          distortion: params.distortion || 0.4,
          wet: params.wet || 0.5
        })
        break

      case 'compressor':
        effect = new Tone.Compressor({
          threshold: params.threshold || -24,
          ratio: params.ratio || 4
        })
        break

      case 'eq':
        effect = new Tone.EQ3({
          low: params.low || 0,
          mid: params.mid || 0,
          high: params.high || 0
        })
        break

      default:
        return
    }

    // Insert effect into chain
    if (track.instrument) {
      track.instrument.disconnect()
      track.instrument.chain(effect, track.channel)
    }

    track.effects.set(effectId, effect)
  }

  removeEffect(trackId: string, effectId: string) {
    const track = this.tracks.get(trackId)
    if (!track) return

    const effect = track.effects.get(effectId)
    if (effect) {
      effect.dispose()
      track.effects.delete(effectId)

      // Reconnect instrument directly to channel
      if (track.instrument) {
        track.instrument.disconnect()
        track.instrument.connect(track.channel)
      }
    }
  }

  setTempo(bpm: number) {
    this.transport.bpm.value = bpm
  }

  setTimeSignature(numerator: number, denominator: number) {
    this.transport.timeSignature = [numerator, denominator]
  }

  play() {
    this.transport.start()
  }

  pause() {
    this.transport.pause()
  }

  stop() {
    this.transport.stop()
  }

  setPosition(bars: number) {
    this.transport.position = `${bars}m`
  }

  getPosition(): number {
    const position = this.transport.position
    // Convert position to bars
    const bars = Tone.Time(position).toBarsBeatsSixteenths()
    return parseFloat(bars.split(':')[0])
  }

  isPlaying(): boolean {
    return this.transport.state === 'started'
  }
}

// Singleton instance
export const audioEngine = new AudioEngine()

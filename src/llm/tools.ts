import type Anthropic from '@anthropic-ai/sdk'

export const dawTools: Anthropic.Tool[] = [
  {
    name: 'create_track',
    description: 'Create a new audio/MIDI track with an instrument. Returns the track ID.',
    input_schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Name for the track (e.g. "Piano", "Drums", "Bass")'
        },
        instrument: {
          type: 'string',
          enum: ['synth', 'sampler', 'drums'],
          description: 'Type of instrument: synth (synthesizer), sampler (piano-like), drums (808 drum machine)'
        }
      },
      required: ['name', 'instrument']
    }
  },

  {
    name: 'delete_track',
    description: 'Delete a track by ID',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track to delete' }
      },
      required: ['trackId']
    }
  },

  {
    name: 'create_clip',
    description: 'Create a new MIDI clip on a track where notes can be added',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track' },
        start: { type: 'number', description: 'Start position in bars (e.g. 0 for beginning)' },
        duration: { type: 'number', description: 'Length in bars (e.g. 4 for 4 bars)' }
      },
      required: ['trackId', 'start', 'duration']
    }
  },

  {
    name: 'add_notes',
    description: 'Add MIDI notes to a clip. Notes use standard notation (C4, D#5, etc.). Time and duration are in bars.',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track' },
        clipId: { type: 'string', description: 'ID of the clip' },
        notes: {
          type: 'array',
          description: 'Array of MIDI notes to add',
          items: {
            type: 'object',
            properties: {
              note: {
                type: 'string',
                description: 'Note name (e.g. C4, D#5, F3). For drums: C1=kick, D1=snare, F#1=hihat'
              },
              time: {
                type: 'number',
                description: 'Start time relative to clip start in bars (0.25 = quarter note)'
              },
              duration: {
                type: 'number',
                description: 'Note length in bars (0.25 = quarter note, 0.5 = half note, 1 = whole note)'
              },
              velocity: {
                type: 'number',
                description: 'Note velocity/volume (0-1, default 0.8)',
                minimum: 0,
                maximum: 1
              }
            },
            required: ['note', 'time', 'duration']
          }
        }
      },
      required: ['trackId', 'clipId', 'notes']
    }
  },

  {
    name: 'set_volume',
    description: 'Set track volume in decibels',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track' },
        db: {
          type: 'number',
          description: 'Volume in dB (-60 to 6, where 0 is unity gain, negative is quieter)',
          minimum: -60,
          maximum: 6
        }
      },
      required: ['trackId', 'db']
    }
  },

  {
    name: 'set_pan',
    description: 'Set track stereo panning',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track' },
        pan: {
          type: 'number',
          description: 'Pan position (-1 = full left, 0 = center, 1 = full right)',
          minimum: -1,
          maximum: 1
        }
      },
      required: ['trackId', 'pan']
    }
  },

  {
    name: 'add_effect',
    description: 'Add an audio effect to a track',
    input_schema: {
      type: 'object',
      properties: {
        trackId: { type: 'string', description: 'ID of the track' },
        effectType: {
          type: 'string',
          enum: ['reverb', 'delay', 'filter', 'distortion', 'compressor', 'eq'],
          description: 'Type of effect to add'
        },
        params: {
          type: 'object',
          description: 'Effect parameters (optional). Examples: reverb{decay:2}, delay{delayTime:"8n",feedback:0.3}, filter{frequency:800,filterType:"lowpass"}',
          properties: {}
        }
      },
      required: ['trackId', 'effectType']
    }
  },

  {
    name: 'set_tempo',
    description: 'Set project tempo in BPM',
    input_schema: {
      type: 'object',
      properties: {
        bpm: {
          type: 'number',
          description: 'Tempo in beats per minute (40-240)',
          minimum: 40,
          maximum: 240
        }
      },
      required: ['bpm']
    }
  },

  {
    name: 'play',
    description: 'Start playback from current position',
    input_schema: {
      type: 'object',
      properties: {}
    }
  },

  {
    name: 'pause',
    description: 'Pause playback',
    input_schema: {
      type: 'object',
      properties: {}
    }
  },

  {
    name: 'stop',
    description: 'Stop playback and return to start',
    input_schema: {
      type: 'object',
      properties: {}
    }
  },

  {
    name: 'get_project_state',
    description: 'Get the current state of the entire DAW project (tracks, tempo, etc.)',
    input_schema: {
      type: 'object',
      properties: {}
    }
  }
]

/**
 * LLM Tools for MPE Control
 *
 * Claude function calling tools for natural language control of MPE expression.
 * These integrate with the existing DAW tools system.
 */

import type Anthropic from '@anthropic-ai/sdk'

/**
 * MPE-specific tools for LLM control
 */
export const mpeTools: Anthropic.Tool[] = [
  {
    name: 'add_mpe_notes',
    description: `Add MIDI notes with MPE expression (per-note pitch bend, pressure, slide).
Use this for expressive, humanized performances with individual note control.
MPE enables effects like vibrato on single notes, per-note filter sweeps, and pitch slides.`,
    input_schema: {
      type: 'object',
      properties: {
        trackId: {
          type: 'string',
          description: 'ID of the track'
        },
        clipId: {
          type: 'string',
          description: 'ID of the clip'
        },
        notes: {
          type: 'array',
          description: 'Array of MPE notes with expression data',
          items: {
            type: 'object',
            properties: {
              note: {
                type: 'string',
                description: 'Note name (e.g., C4, D#5)'
              },
              time: {
                type: 'number',
                description: 'Start time in bars relative to clip start'
              },
              duration: {
                type: 'number',
                description: 'Duration in bars'
              },
              velocity: {
                type: 'number',
                description: 'Velocity 0-1',
                minimum: 0,
                maximum: 1
              },
              expression: {
                type: 'object',
                description: 'MPE expression values',
                properties: {
                  pitchBend: {
                    type: 'number',
                    description: 'Pitch bend in semitones (-48 to +48). Use for vibrato, slides, bends.'
                  },
                  pressure: {
                    type: 'number',
                    description: 'Pressure/aftertouch 0-1. Controls filter cutoff or volume.',
                    minimum: 0,
                    maximum: 1
                  },
                  slide: {
                    type: 'number',
                    description: 'Slide/timbre 0-1 (CC74). Controls brightness.',
                    minimum: 0,
                    maximum: 1
                  },
                  strikeVelocity: {
                    type: 'number',
                    description: 'Initial strike velocity override 0-1',
                    minimum: 0,
                    maximum: 1
                  },
                  liftVelocity: {
                    type: 'number',
                    description: 'Release velocity 0-1',
                    minimum: 0,
                    maximum: 1
                  }
                }
              },
              expressionCurve: {
                type: 'array',
                description: 'Time-varying expression automation',
                items: {
                  type: 'object',
                  properties: {
                    time: {
                      type: 'number',
                      description: 'Time offset 0-1 (normalized to note duration)'
                    },
                    expression: {
                      type: 'object',
                      description: 'Expression values at this point',
                      properties: {
                        pitchBend: { type: 'number' },
                        pressure: { type: 'number' },
                        slide: { type: 'number' }
                      }
                    }
                  },
                  required: ['time', 'expression']
                }
              }
            },
            required: ['note', 'time', 'duration', 'velocity']
          }
        }
      },
      required: ['trackId', 'clipId', 'notes']
    }
  },

  {
    name: 'apply_expression_preset',
    description: `Apply a named expression preset to notes. Available presets:
- vibrato: Subtle pitch modulation
- swell: Gradual pressure increase then release
- crescendo: Building intensity
- decrescendo: Fading intensity
- bright: High slide for brighter timbre
- dark: Low slide for darker timbre
- expressive: Full range pressure response
- subtle: Gentle expression
- aggressive: High velocity and pressure
- bendUp: Pitch bend up whole step
- bendDown: Pitch bend down whole step
- slideIn: Slide into note from below
- slideOut: Slide out of note downward`,
    input_schema: {
      type: 'object',
      properties: {
        trackId: {
          type: 'string',
          description: 'ID of the track'
        },
        clipId: {
          type: 'string',
          description: 'ID of the clip'
        },
        noteIndices: {
          type: 'array',
          items: { type: 'number' },
          description: 'Indices of notes in the clip to apply preset to (0-indexed). Omit to apply to all notes.'
        },
        preset: {
          type: 'string',
          enum: [
            'vibrato', 'swell', 'crescendo', 'decrescendo',
            'bright', 'dark', 'expressive', 'subtle', 'aggressive',
            'bendUp', 'bendDown', 'slideIn', 'slideOut'
          ],
          description: 'Name of the expression preset to apply'
        }
      },
      required: ['trackId', 'clipId', 'preset']
    }
  },

  {
    name: 'humanize_notes',
    description: `Add human-like variation to notes using MPE expression.
Randomly varies velocity, timing, and expression to make MIDI feel more natural.`,
    input_schema: {
      type: 'object',
      properties: {
        trackId: {
          type: 'string',
          description: 'ID of the track'
        },
        clipId: {
          type: 'string',
          description: 'ID of the clip'
        },
        amount: {
          type: 'number',
          description: 'Humanization amount 0-1 (0 = none, 1 = maximum variation)',
          minimum: 0,
          maximum: 1
        },
        options: {
          type: 'object',
          description: 'Which aspects to humanize',
          properties: {
            velocity: {
              type: 'boolean',
              description: 'Vary velocity (default true)'
            },
            timing: {
              type: 'boolean',
              description: 'Vary timing slightly (default true)'
            },
            pitchBend: {
              type: 'boolean',
              description: 'Add subtle pitch variation (default false)'
            },
            pressure: {
              type: 'boolean',
              description: 'Add pressure variation (default true)'
            }
          }
        }
      },
      required: ['trackId', 'clipId', 'amount']
    }
  },

  {
    name: 'set_note_expression',
    description: 'Set MPE expression for specific notes in a clip',
    input_schema: {
      type: 'object',
      properties: {
        trackId: {
          type: 'string',
          description: 'ID of the track'
        },
        clipId: {
          type: 'string',
          description: 'ID of the clip'
        },
        noteIndex: {
          type: 'number',
          description: 'Index of the note to modify (0-indexed)'
        },
        expression: {
          type: 'object',
          description: 'Expression values to set',
          properties: {
            pitchBend: {
              type: 'number',
              description: 'Pitch bend in semitones (-48 to +48)'
            },
            pressure: {
              type: 'number',
              description: 'Pressure 0-1',
              minimum: 0,
              maximum: 1
            },
            slide: {
              type: 'number',
              description: 'Slide/timbre 0-1',
              minimum: 0,
              maximum: 1
            }
          }
        }
      },
      required: ['trackId', 'clipId', 'noteIndex', 'expression']
    }
  },

  {
    name: 'create_expression_automation',
    description: `Create time-varying expression curves for notes.
Use for effects like gradual vibrato, filter sweeps, or pitch bends over time.`,
    input_schema: {
      type: 'object',
      properties: {
        trackId: {
          type: 'string',
          description: 'ID of the track'
        },
        clipId: {
          type: 'string',
          description: 'ID of the clip'
        },
        noteIndex: {
          type: 'number',
          description: 'Index of the note to automate (0-indexed)'
        },
        parameter: {
          type: 'string',
          enum: ['pitchBend', 'pressure', 'slide'],
          description: 'Which expression parameter to automate'
        },
        curve: {
          type: 'array',
          description: 'Automation curve points',
          items: {
            type: 'object',
            properties: {
              time: {
                type: 'number',
                description: 'Time position 0-1 (normalized to note duration)',
                minimum: 0,
                maximum: 1
              },
              value: {
                type: 'number',
                description: 'Parameter value at this point'
              }
            },
            required: ['time', 'value']
          }
        }
      },
      required: ['trackId', 'clipId', 'noteIndex', 'parameter', 'curve']
    }
  },

  {
    name: 'configure_mpe',
    description: 'Configure MPE settings for the project',
    input_schema: {
      type: 'object',
      properties: {
        pitchBendRange: {
          type: 'number',
          description: 'Pitch bend range in semitones (default 48 for MPE, some synths use 12)',
          minimum: 1,
          maximum: 96
        },
        zoneType: {
          type: 'string',
          enum: ['single', 'lower', 'upper'],
          description: 'MPE zone configuration: single (full range), lower (ch 2-8), upper (ch 9-15)'
        },
        expressionMapping: {
          type: 'object',
          description: 'How expression parameters affect sound',
          properties: {
            pressureToFilter: {
              type: 'boolean',
              description: 'Pressure controls filter cutoff (default true)'
            },
            pressureToVolume: {
              type: 'boolean',
              description: 'Pressure controls volume (default false)'
            },
            slideToFilter: {
              type: 'boolean',
              description: 'Slide controls brightness (default true)'
            }
          }
        }
      }
    }
  },

  {
    name: 'get_mpe_status',
    description: 'Get current MPE engine status including active notes and configuration',
    input_schema: {
      type: 'object',
      properties: {}
    }
  }
]

/**
 * All DAW tools including MPE
 * Use this to replace or extend the standard tools array
 */
export function getAllTools(includeStandard: boolean = true): Anthropic.Tool[] {
  if (includeStandard) {
    // Import standard tools and combine
    // This would be: return [...dawTools, ...mpeTools]
    return mpeTools
  }
  return mpeTools
}

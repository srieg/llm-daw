import Anthropic from '@anthropic-ai/sdk'
import { dawTools } from './tools'
import { useDAW } from '../store/dawStore'

export interface Message {
  role: 'user' | 'assistant'
  content: string
}

export class LLMController {
  private anthropic: Anthropic
  private conversationHistory: Anthropic.MessageParam[] = []

  constructor(apiKey: string) {
    this.anthropic = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  }

  async sendMessage(userMessage: string): Promise<string> {
    // Add user message to history
    this.conversationHistory.push({
      role: 'user',
      content: userMessage
    })

    let response = await this.anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      system: `You are an AI music producer assistant controlling a DAW (Digital Audio Workstation).

Your role is to help users create music through natural conversation. When users ask you to create music:

1. Think about appropriate musical choices (tempo, instruments, melodies, rhythms)
2. Use the available tools to create tracks, add notes, and apply effects
3. Explain what you're creating in musical terms
4. Always start playback after creating something so the user can hear it

Musical guidelines:
- Tempo ranges: Lofi/Chill (70-90 BPM), Hip-hop (80-110), House (120-130), Techno (130-145)
- Common time signature: 4/4
- Quarter note = 0.25 bars, Half note = 0.5 bars, Whole note = 1 bar
- For drums: C1=kick, D1=snare, F#1=hihat
- Use musical scales (C major: C,D,E,F,G,A,B; C minor: C,D,Eb,F,G,Ab,Bb; Pentatonic: C,D,E,G,A)
- Apply effects tastefully (reverb wet < 0.4, delay feedback < 0.4)
- Keep volume reasonable (-12 to -6 dB for individual tracks)

Available instruments:
- synth: Synthesizer for melodies, bass, pads
- sampler: Piano-like instrument for realistic tones
- drums: 808 drum machine (kick, snare, hihat)

Be creative, musical, and conversational!`,
      tools: dawTools,
      messages: this.conversationHistory
    })

    // Process tool calls
    while (response.stop_reason === 'tool_use') {
      const toolUseBlocks = response.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
      )

      // Execute all tools and collect results
      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const toolUse of toolUseBlocks) {
        try {
          const result = await this.executeTool(toolUse.name, toolUse.input)
          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: JSON.stringify(result)
          })
        } catch (error) {
          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: JSON.stringify({ error: String(error) }),
            is_error: true
          })
        }
      }

      // Add assistant response and tool results to history
      this.conversationHistory.push({
        role: 'assistant',
        content: response.content
      })

      this.conversationHistory.push({
        role: 'user',
        content: toolResults
      })

      // Continue conversation with tool results
      response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        system: this.conversationHistory[0]?.role === 'user' ? undefined : (this.conversationHistory[0]?.content as string),
        tools: dawTools,
        messages: this.conversationHistory.slice(this.conversationHistory[0]?.role === 'user' ? 0 : 1)
      })
    }

    // Extract text response
    const textBlocks = response.content.filter(
      (block): block is Anthropic.TextBlock => block.type === 'text'
    )
    const responseText = textBlocks.map(block => block.text).join('\n')

    // Add final assistant response to history
    this.conversationHistory.push({
      role: 'assistant',
      content: responseText
    })

    return responseText
  }

  private async executeTool(name: string, input: any): Promise<any> {
    const actions = useDAW.getState().actions
    const state = useDAW.getState()

    switch (name) {
      case 'create_track':
        const trackId = actions.createTrack(input.name, input.instrument)
        return { success: true, trackId, message: `Created ${input.instrument} track "${input.name}"` }

      case 'delete_track':
        actions.deleteTrack(input.trackId)
        return { success: true, message: `Deleted track ${input.trackId}` }

      case 'create_clip':
        const clipId = actions.createClip(input.trackId, input.start, input.duration)
        return { success: true, clipId, message: `Created clip on track ${input.trackId}` }

      case 'add_notes':
        // Ensure velocity defaults to 0.8
        const notes = input.notes.map((note: any) => ({
          ...note,
          velocity: note.velocity ?? 0.8
        }))
        actions.addNotesToClip(input.trackId, input.clipId, notes)
        return { success: true, message: `Added ${notes.length} notes to clip` }

      case 'set_volume':
        actions.setVolume(input.trackId, input.db)
        return { success: true, message: `Set volume to ${input.db}dB` }

      case 'set_pan':
        actions.setPan(input.trackId, input.pan)
        return { success: true, message: `Set pan to ${input.pan}` }

      case 'add_effect':
        actions.addEffect(input.trackId, input.effectType, input.params || {})
        return { success: true, message: `Added ${input.effectType} effect` }

      case 'set_tempo':
        actions.setTempo(input.bpm)
        return { success: true, message: `Set tempo to ${input.bpm} BPM` }

      case 'play':
        actions.play()
        return { success: true, message: 'Started playback' }

      case 'pause':
        actions.pause()
        return { success: true, message: 'Paused playback' }

      case 'stop':
        actions.stop()
        return { success: true, message: 'Stopped playback' }

      case 'get_project_state':
        return {
          success: true,
          state: {
            tempo: state.tempo,
            timeSignature: state.timeSignature,
            trackCount: Object.keys(state.tracks).length,
            tracks: Object.values(state.tracks).map(t => ({
              id: t.id,
              name: t.name,
              instrument: t.instrument,
              clipCount: t.clips.length,
              effectCount: t.effects.length
            }))
          }
        }

      default:
        throw new Error(`Unknown tool: ${name}`)
    }
  }

  clearHistory() {
    this.conversationHistory = []
  }
}

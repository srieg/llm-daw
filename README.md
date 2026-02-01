# LLM DAW - Natural Language Audio Mixing (Experimental)

> **Talk to this browser DAW like you'd talk to a producer:** "make the bass warmer, add some sizzle to the hi-hats." Claude translates your requests into EQ, compression, and effects using a library of audio engineering knowledge.

<!-- TODO: Add demo.gif here -->
<!-- ![LLM DAW Demo](./public/demo.gif) -->

## Status: Alpha Prototype

This is an **experimental research project** exploring natural language control of audio production. Expect bugs, missing features, and rough edges.

### Current Limitations

- **Web mode cannot export audio** (Tone.js limitation)
- **Reaper mode requires paid software** ($60 for REAPER)
- **Requires Anthropic API key** (not free to use)
- **Zero test coverage** (alpha quality)
- **Audio descriptors are unvalidated** (mappings exist, comprehensive testing pending)

## What This Does

Most "AI music" tools generate audio blobs. LLM DAW takes a different approach: it understands **subjective audio terms** and translates them into precise DSP parameters:

- **"Make it warmer"** → EQ boost at 250Hz, tape saturation, high shelf cut
- **"Add more sizzle"** → Air frequencies enhanced, subtle harmonic distortion
- **"Punchy drums"** → Fast attack compression, transient shaping, low-mid boost

This uses **355 lines of audio engineering mappings** (in `audioDescriptors.js`) developed by studying how professional engineers translate creative direction into technical settings.

## Two Modes of Operation

### Web Mode (Zero Install)
Browser-based DAW using Tone.js - perfect for quick ideas and learning.

```bash
npm install && npm run dev
# Open http://localhost:5173
# Requires: ANTHROPIC_API_KEY in localStorage
```

**Limitations:** Cannot export audio, browser audio quality only.

### Reaper Bridge Mode (Professional Quality)
Full control of REAPER DAW via WebSocket bridge - professional audio quality, VST plugins, unlimited tracks.

```bash
# Terminal 1: Start bridge server
cd bridge && npm install && npm start

# Terminal 2: Start frontend
npm run dev
```

**Requirements:**
- [REAPER](https://www.reaper.fm/) ($60, industry standard DAW)
- [total-reaper-mcp](https://github.com/shiehn/total-reaper-mcp) by @shiehn (provides MCP integration)
- Anthropic API key

## Try These Commands

Once running, paste these into the chat:

**Getting Started:**
- "Create a chill lofi beat with drums and piano"
- "Make a dark techno track at 140 BPM"

**Natural Language Mixing:**
- "Make the bass warmer with more body"
- "Add some air and sparkle to the piano"
- "The drums need more punch - make them hit harder"
- "Give the whole mix more width and space"

**Precise Control:**
- "Set the piano reverb to 30% wet"
- "Add a low-pass filter at 2kHz to the synth"
- "Compress the drums with fast attack"

## Architecture

```
Web Mode:
  Chat → Claude AI → Function Calls → Zustand Store → Tone.js → Audio

Reaper Bridge Mode:
  Chat → Claude AI → Multi-Agent System → WebSocket → REAPER
                            ↓
                    Orchestrator Agent
                     ↙     ↓     ↘
              Mixing   Composition  Mastering
              Agent      Agent       Agent
```

**Note:** The "600+ tools" in Reaper mode come from [@shiehn's total-reaper-mcp](https://github.com/shiehn/total-reaper-mcp), not this project.

### Audio Descriptor System

```javascript
// Example mapping from audioDescriptors.js
"warmer": {
  eq: [
    { freq: 250, q: 1.0, gain: 3, type: 'bell' },
    { freq: 400, q: 0.7, gain: 2, type: 'bell' },
    { freq: 8000, q: 0.5, gain: -2, type: 'high_shelf' }
  ],
  saturation: { amount: 10, type: 'tape' }
}
```

The multi-agent system routes requests intelligently:
- **Mixing Agent**: "warmer", "brighter", "wider", "punchy" → EQ, compression, effects
- **Composition Agent**: "create", "melody", "chord", "beat" → Track creation, MIDI
- **Mastering Agent**: "louder", "balanced", "polished" → Master bus processing

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite + TailwindCSS
- **Audio (Web)**: Tone.js
- **Audio (Pro)**: REAPER via MCP
- **AI**: Claude Sonnet 4.5 with function calling
- **State**: Zustand
- **Bridge**: Node.js + WebSocket

## Roadmap

**Completed:**
- [x] Natural language track creation
- [x] Multi-instrument support (synth, sampler, drums)
- [x] Audio effects (reverb, delay, filter, compression, EQ)
- [x] Reaper bridge integration
- [x] Multi-agent orchestration
- [x] 40+ audio descriptor mappings
- [x] Visual timeline with playhead sync

**In Progress:**
- [ ] Before/after audio examples (proving descriptors work)
- [ ] Demo video
- [ ] MPE integration (per-note expression)

**Future:**
- [ ] Audio waveform visualization
- [ ] Project export (WAV/MP3 for web mode)
- [ ] Undo/redo
- [ ] Test suite
- [ ] Hosted demo

## Why This Exists

Professional audio engineers spend years learning to translate "make it warmer" into "boost 250Hz by 3dB with a Q of 1.0 and add subtle tape saturation." This project explores whether we can encode that knowledge into a system anyone can use.

The goal isn't to replace musicians - it's to **experiment with democratizing the technical craft** of audio engineering so creators can focus on creativity.

## Contributing

This is an experimental project exploring LLM-controlled music production. Issues and PRs welcome. Be aware this is alpha-quality software.

## License

MIT

---

Built with [Tone.js](https://tonejs.github.io/), [Anthropic Claude](https://www.anthropic.com/), [React](https://react.dev/), and lots of caffeine.

**Acknowledgments:** Reaper integration powered by [@shiehn's total-reaper-mcp](https://github.com/shiehn/total-reaper-mcp).

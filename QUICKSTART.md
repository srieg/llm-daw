# Quick Start Guide - LLM DAW

## Get Started in 3 Minutes

### 1. Install and Run

```bash
npm install
npm run dev
```

Open http://localhost:5173

### 2. Configure API Key

When the app loads:
1. You'll see a settings modal
2. Enter your Anthropic API key (get one at https://console.anthropic.com/)
3. Click "Save"

### 3. Create Your First Track

Click one of the example prompts, or type your own:

**Example 1: Lofi Beat**
```
Create a chill lofi beat with drums and piano
```

Claude will:
- Create a drum track with kick, snare, hihat
- Create a piano track with a melody
- Set tempo to ~85 BPM
- Add effects (reverb, lowpass filter)
- Auto-play the result

**Example 2: Techno Track**
```
Make a dark techno track at 140 BPM
```

Claude will:
- Set tempo to 140 BPM
- Create driving drums
- Add dark synth bass
- Apply distortion/compression
- Play the track

### 4. Iterate and Refine

Continue the conversation:

```
Make the drums louder
Add reverb to the synth
Create a melody in C minor
Make it slower and darker
```

Claude understands context and will modify your existing project!

## Common Commands

### Track Creation
- "Create a [instrument] track" (synth, drums, sampler)
- "Add a bass line in E minor"
- "Create drums with a four-on-the-floor pattern"

### Tempo & Feel
- "Set tempo to 120 BPM"
- "Make it slower/faster"
- "Speed it up by 20 BPM"

### Effects & Mixing
- "Add reverb to the piano"
- "Make the drums quieter"
- "Add a lowpass filter to the bass"
- "Pan the hi-hats to the right"

### Musical Concepts
- "Create a sad melody in C minor"
- "Add a happy chord progression in G major"
- "Make it more uplifting"
- "Add tension with suspended chords"

## Understanding the Interface

### Left Panel: Track List
- View all tracks
- Adjust volume/pan per track
- Mute/Solo buttons
- Delete tracks

### Center: Timeline (Coming Soon)
- Visual representation of clips
- Currently shows welcome screen

### Right Panel: Chat
- Natural language input
- Conversation history
- Claude's responses

### Bottom: Transport
- Play/Pause/Stop buttons
- Tempo control
- Playback status

## Tips

1. **Be Specific**: "Create a chill lofi beat" works better than just "make music"

2. **Iterate**: Start simple, then refine. "Add drums" → "Make them quieter" → "Add reverb"

3. **Use Musical Terms**: Claude understands music theory - use scale names, chord types, tempo markings

4. **Ask Questions**: "What tracks do I have?" or "What's the current tempo?"

5. **Reference Context**: "Make that last melody sadder" - Claude remembers what you created

## Troubleshooting

**No sound?**
- Check your system volume
- Make sure you clicked Play
- Browser may require user interaction before playing audio - click anywhere first

**API errors?**
- Verify your API key is correct
- Check you have credits at https://console.anthropic.com/
- Check browser console for details (F12)

**Slow responses?**
- Complex requests take longer
- Claude is generating and executing multiple function calls
- Typically 3-10 seconds for most requests

## Next Steps

Once comfortable with basics:
1. Experiment with complex compositions (verse/chorus structure)
2. Try different genres (jazz, electronic, classical)
3. Combine multiple instruments
4. Use effects creatively
5. Ask Claude to explain what it's creating

Have fun making music with AI!

# Audio Descriptor Test Prompts

This file contains comprehensive test prompts for all 32 audio descriptors in the LLM DAW system.

## Table of Contents
- [Tonal/Frequency Descriptors](#tonalfrequency-descriptors)
- [Clarity/Presence Descriptors](#claritypresence-descriptors)
- [Dynamic Descriptors](#dynamic-descriptors)
- [Spatial Descriptors](#spatial-descriptors)
- [Harmonic Content Descriptors](#harmonic-content-descriptors)
- [Frequency-Specific Issues](#frequency-specific-issues)
- [Genre-Specific Descriptors](#genre-specific-descriptors)
- [Instrument-Specific Descriptors](#instrument-specific-descriptors)

---

## Tonal/Frequency Descriptors

### warmer
**DSP:** EQ boost at 250Hz (+3dB), 400Hz (+2dB), high shelf cut at 8kHz (-2dB) + tape saturation (10%)
**Test Prompts:**
1. "Make the bass warmer"
2. "Add some warmth to the piano"
3. "I want a warmer sound on the synth pad"
**Expected:** Low-mid boost for body, high-end reduction for smoothness, subtle tape saturation for analog warmth

---

### brighter
**DSP:** EQ boost at 5kHz (+2dB), high shelf at 10kHz (+3dB)
**Test Prompts:**
1. "Make the guitar brighter"
2. "Add brightness to the hi-hats"
3. "The vocals need to be brighter"
**Expected:** High-frequency boost for sparkle and air, enhanced presence in the mix

---

### darker
**DSP:** High shelf cut at 8kHz (-4dB), low shelf boost at 200Hz (+2dB)
**Test Prompts:**
1. "Make the synth darker"
2. "The lead needs to be darker and more subdued"
3. "Can you darken the pad?"
**Expected:** Reduced high frequencies, emphasized low frequencies for a mellow, dark tone

---

### sizzle
**DSP:** EQ boost at 8kHz (+3dB) and 12kHz (+2dB), harmonic exciter saturation (20%), harmonic generation at 8kHz (25% drive)
**Test Prompts:**
1. "Add sizzle to the cymbals"
2. "I want more sizzle on the high-end"
3. "Make the hi-hats sizzle"
**Expected:** Enhanced high-frequency content with harmonic excitement, bright and shimmery character

---

## Clarity/Presence Descriptors

### clarity
**DSP:** EQ boost at 2.5kHz (+2dB), cuts at 500Hz (-3dB) and 300Hz (-2dB), compression (2.5:1 ratio, -18dB threshold)
**Test Prompts:**
1. "Add clarity to the vocals"
2. "The mix needs more clarity"
3. "Make the piano clearer"
**Expected:** Enhanced mid-range presence, reduced muddiness, controlled dynamics for definition

---

### muddy (PROBLEM - needs fixing)
**DSP:** EQ cuts at 250Hz (-4dB) and 400Hz (-3dB)
**Test Prompts:**
1. "The bass sounds muddy, fix it"
2. "This track is too muddy"
3. "Remove the muddiness from the guitar"
**Expected:** Low-mid frequency reduction to clean up cloudy, indistinct sound

---

### presence
**DSP:** EQ boost at 3kHz (+3dB) and 5kHz (+2dB), compression (3:1 ratio, -15dB threshold)
**Test Prompts:**
1. "Add presence to the vocals"
2. "Make the guitar more present in the mix"
3. "I need more presence on the snare"
**Expected:** Forward, in-your-face quality with enhanced mid-high frequencies and controlled dynamics

---

## Dynamic Descriptors

### punchy
**DSP:** Fast compression (4:1 ratio, -12dB threshold, 3ms attack, 80ms release), transient shaping (+15% attack, -10% sustain)
**Test Prompts:**
1. "Make the drums more punchy"
2. "Add punch to the kick drum"
3. "The snare needs to be punchier"
**Expected:** Enhanced transients with strong attack, controlled dynamics for impact and power

---

### smooth
**DSP:** Gentle compression (2:1 ratio, -20dB threshold, 30ms attack, 200ms release, 6dB knee), subtle high shelf cut at 6kHz (-1dB)
**Test Prompts:**
1. "Make the vocals smoother"
2. "Smooth out the bass line"
3. "I want a smoother sound on the pad"
**Expected:** Controlled, gentle dynamics without harsh edges, soft compression envelope

---

### aggressive
**DSP:** Heavy compression (8:1 ratio, -18dB threshold, 1ms attack, 50ms release, 0dB knee), hard clipping saturation (35%)
**Test Prompts:**
1. "Make the drums more aggressive"
2. "Add aggression to the distorted guitar"
3. "The 808 needs to be more aggressive"
**Expected:** Hard-hitting, heavily compressed and distorted sound with maximum intensity

---

## Spatial Descriptors

### wide
**DSP:** Stereo width expansion (150%), mid-side processing, ping-pong delay (15ms, 0% feedback, 20% mix)
**Test Prompts:**
1. "Make the synth wider"
2. "Widen the stereo image on the pad"
3. "I want a wider sound on the strings"
**Expected:** Expanded stereo field with enhanced left-right separation

---

### narrow
**DSP:** Stereo width reduction (50%), mid-side processing
**Test Prompts:**
1. "Make the bass more narrow"
2. "Narrow the kick drum to center"
3. "The vocals should be narrower"
**Expected:** Mono or centered image with reduced stereo width

---

### spacious
**DSP:** Large hall reverb (0.8 room size, 3.5s decay, 30ms pre-delay, 30% wet, hall type)
**Test Prompts:**
1. "Make the vocals more spacious"
2. "Add space to the piano"
3. "I want a more spacious sound on the strings"
**Expected:** Reverberant, large ambient space with long decay and depth

---

### dry
**DSP:** Minimal reverb (5% wet, 0.2 room size, 0.8s decay)
**Test Prompts:**
1. "Make the vocals drier"
2. "Remove the space from the drums"
3. "I want a dry sound on the guitar"
**Expected:** Minimal reverb and ambience, close and intimate sound

---

## Harmonic Content Descriptors

### grit
**DSP:** Tube saturation (25%), subtle EQ boost at 1kHz (+1dB)
**Test Prompts:**
1. "Add grit to the bass"
2. "I want more grit on the guitar"
3. "Make the vocals grittier"
**Expected:** Subtle distortion and harmonic character from tube-style saturation

---

### clean
**DSP:** No saturation (0%)
**Test Prompts:**
1. "Make the guitar clean"
2. "Clean up the synth sound"
3. "I want a cleaner bass tone"
**Expected:** Pristine, uncolored sound with reduced or removed saturation/distortion

---

### fat
**DSP:** Low shelf boost at 100Hz (+3dB), EQ boost at 200Hz (+2dB), tape saturation (15%), compression (2.5:1 ratio, -16dB threshold)
**Test Prompts:**
1. "Make the bass fatter"
2. "Fatten up the kick drum"
3. "I want a fatter sound on the synth"
**Expected:** Full, thick, rich sound with enhanced low-end and body

---

### thin (PROBLEM - needs fixing)
**DSP:** EQ boost at 200Hz (+4dB) and 400Hz (+2dB)
**Test Prompts:**
1. "The guitar sounds thin, fix it"
2. "This vocal is too thin"
3. "Add body to the thin piano sound"
**Expected:** Added low-mid frequencies to restore fullness and body to weak-sounding sources

---

## Frequency-Specific Issues

### boxy (PROBLEM - needs fixing)
**DSP:** EQ cuts at 300Hz (-4dB) and 400Hz (-3dB)
**Test Prompts:**
1. "The vocal sounds boxy"
2. "Remove the boxiness from the acoustic guitar"
3. "Fix the boxy sound on the snare"
**Expected:** Reduction of 200-500Hz resonance that causes hollow, confined sound

---

### harsh (PROBLEM - needs fixing)
**DSP:** EQ cuts at 3kHz (-3dB) and 4kHz (-2dB), de-esser at 6kHz (-20dB threshold)
**Test Prompts:**
1. "The cymbals sound harsh"
2. "Remove harshness from the vocals"
3. "The guitar is too harsh in the high-mids"
**Expected:** Reduction of unpleasant high-mid frequencies, de-essing for sibilance control

---

### nasal (PROBLEM - needs fixing)
**DSP:** Narrow EQ cut at 1kHz (-4dB, Q=4.0)
**Test Prompts:**
1. "The vocal sounds nasal"
2. "Fix the nasal tone on the guitar"
3. "Remove the nasality from the synth lead"
**Expected:** Surgical reduction of 1kHz resonance causing nose-like tone quality

---

## Genre-Specific Descriptors

### lofi
**DSP:** High-pass filter at 100Hz, low-pass filter at 8kHz, tape saturation (20%), bit crushing (12-bit, 0.5x sample rate reduction)
**Test Prompts:**
1. "Make the beat lofi"
2. "Add a lofi effect to the piano"
3. "I want a lofi sound on this track"
**Expected:** Degraded, vintage sound with reduced bandwidth and digital/analog artifacts

---

### hifi
**DSP:** Clean high-pass at 20Hz, clean low-pass at 20kHz (transparent filtering)
**Test Prompts:**
1. "Make the mix hifi"
2. "I want a high-fidelity sound"
3. "Clean up the track to hifi quality"
**Expected:** High-fidelity, pristine sound with full frequency response and minimal coloration

---

## Instrument-Specific Descriptors

### Bass: sub
**DSP:** EQ boost at 60Hz (+4dB)
**Test Prompts:**
1. "Add sub to the bass"
2. "I want more sub frequencies on the 808"
3. "Boost the sub on the bassline"
**Expected:** Enhanced sub-bass frequencies for deep low-end extension

---

### Bass: thick
**DSP:** EQ boost at 100Hz (+3dB), tape saturation (15%)
**Test Prompts:**
1. "Make the bass thicker"
2. "I want a thick bass sound"
3. "Thicken up the 808"
**Expected:** Fuller bass tone with enhanced fundamental frequencies and harmonic warmth

---

### Bass: growl
**DSP:** Distortion saturation (30%), EQ boost at 800Hz (+3dB)
**Test Prompts:**
1. "Add growl to the bass"
2. "Make the bass growl more"
3. "I want a growling bass tone"
**Expected:** Aggressive distorted character with enhanced mid-frequency harmonics

---

### Vocals: intimate
**DSP:** Heavy compression (4:1 ratio, -18dB threshold), EQ boost at 3kHz (+2dB)
**Test Prompts:**
1. "Make the vocals more intimate"
2. "I want an intimate vocal sound"
3. "Add intimacy to the vocal performance"
**Expected:** Close, controlled vocal presence with enhanced clarity and proximity

---

### Vocals: airy
**DSP:** EQ boost at 12kHz (+3dB)
**Test Prompts:**
1. "Make the vocals airy"
2. "Add air to the vocal"
3. "I want a more airy vocal sound"
**Expected:** Enhanced high-frequency extension for breath and spaciousness

---

### Vocals: powerful
**DSP:** Heavy compression (6:1 ratio, -12dB threshold), light saturation (10%)
**Test Prompts:**
1. "Make the vocals more powerful"
2. "I want a powerful vocal sound"
3. "Add power to the vocal performance"
**Expected:** Aggressive, upfront vocal presence with controlled dynamics and harmonic enhancement

---

### Drums: tight
**DSP:** Fast compression (5:1 ratio, -10dB threshold, 1ms attack, 50ms release)
**Test Prompts:**
1. "Make the drums tight"
2. "I want a tighter drum sound"
3. "Tighten up the drum mix"
**Expected:** Controlled, punchy drums with fast transient response and minimal sustain

---

### Drums: roomy
**DSP:** Medium reverb (0.6 room size, 1.5s decay, 25% wet)
**Test Prompts:**
1. "Make the drums roomy"
2. "Add room to the drum sound"
3. "I want a more roomy drum mix"
**Expected:** Natural room ambience with moderate decay time for spatial depth

---

## Multi-Descriptor Test Cases

These prompts test the system's ability to handle multiple descriptors in a single request:

### Combined Descriptors
1. "Make the bass warmer and punchier"
   - **Expected:** Low-mid EQ boost + tape saturation + fast compression + transient shaping

2. "Add clarity and presence to the vocals"
   - **Expected:** Mid-range boost + low-mid cuts + compression from both descriptors

3. "Make the synth wider and more spacious"
   - **Expected:** Stereo width expansion + hall reverb

4. "The guitar is harsh and muddy, fix it"
   - **Expected:** High-mid cuts + low-mid cuts + de-essing

5. "I want the drums fat and aggressive"
   - **Expected:** Low-end boost + tape saturation + heavy compression + hard clipping

### Track-Specific Requests
6. "Make the kick drum punchy and fat"
   - **Expected:** Transient enhancement + low-end boost + saturation + fast compression

7. "Add sizzle and brightness to the hi-hats"
   - **Expected:** High-frequency boost + harmonic exciter + air bands

8. "The piano sounds thin and boxy"
   - **Expected:** 200-400Hz boost to fix thin + 300-400Hz cut to fix boxy

9. "Make the pad warmer and more spacious"
   - **Expected:** Low-mid boost + high-shelf cut + tape saturation + hall reverb

10. "I want the snare to be punchy but smooth"
    - **Expected:** Fast attack compression + transient shaping + gentle release + soft knee

---

## Edge Cases & Complex Scenarios

### Conflicting Descriptors
1. "Make the bass warmer and brighter"
   - **Expected:** Low-mid boost from warmer + high-frequency boost from brighter (both applied)

2. "Add clarity but keep it smooth"
   - **Expected:** Mid boost + low-mid cut from clarity + gentle compression from smooth

### Problem Descriptors (Corrective)
3. "The vocal is harsh, nasal, and muddy"
   - **Expected:** Multiple corrective EQ cuts: 3-4kHz, 1kHz, 250-400Hz + de-esser

4. "This guitar sounds thin and boxy"
   - **Expected:** Boost 200-400Hz for thin + cut 300-400Hz for boxy (intelligent balancing)

### Instrument Context
5. "Make the bass sub and thick"
   - **Expected:** Uses bass-specific descriptors: 60Hz boost + 100Hz boost + saturation

6. "The vocals need to be intimate and airy"
   - **Expected:** Uses vocal-specific descriptors: compression + 3kHz boost + 12kHz boost

7. "Tight and roomy drums"
   - **Expected:** Fast compression for tight + room reverb for roomy (both applied)

---

## Test Coverage Summary

**Total Descriptors:** 32
- General Audio Descriptors: 23
- Instrument-Specific Descriptors: 9

**Test Prompt Categories:**
- Single descriptor tests: 32
- Multi-descriptor combinations: 10
- Edge cases and conflicts: 7
- **Total test prompts:** 49+

**DSP Categories Covered:**
- EQ (frequency shaping)
- Compression (dynamics)
- Saturation/Distortion (harmonics)
- Reverb (space)
- Stereo imaging (width)
- Transient shaping (attack/sustain)
- De-essing (sibilance control)
- Bit crushing (degradation)
- Harmonic excitement

**Expected System Behaviors:**
1. Parse natural language descriptors from user input
2. Map descriptors to DSP parameter combinations
3. Handle multiple descriptors in single request
4. Apply instrument-specific processing when detected
5. Combine overlapping parameters intelligently
6. Identify and fix "problem" descriptors (muddy, harsh, thin, boxy, nasal)

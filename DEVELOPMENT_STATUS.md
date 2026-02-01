# LLM DAW - Development Status

**Last Updated:** 2025-12-02
**Current Readiness:** 4/10 → Target 7/10
**Status:** HOLD LAUNCH until proof assets exist

---

## Product Summary

LLM DAW is an experimental browser-based DAW that understands natural language audio terms. Users can say "make the bass warmer" and the system translates this into precise DSP parameters (EQ, compression, saturation).

**Core Innovation:** 355 lines of audio engineering mappings that translate 40+ subjective terms ("warmer", "punchy", "sizzle") into technical DSP settings.

**Two Modes:**
1. **Web Mode** - Browser-based with Tone.js (can't export audio)
2. **Reaper Bridge** - Professional quality via REAPER DAW + MCP

---

## What's Built (Verified Working)

- [x] Web mode DAW with Tone.js (300 LOC)
- [x] Claude Sonnet 4.5 integration (199 LOC)
- [x] 12 basic DAW tools (create track, add notes, effects, transport)
- [x] Visual timeline with playhead sync
- [x] Reaper bridge WebSocket connection
- [x] Multi-agent system (Orchestrator, Mixing, Composition, Mastering)
- [x] 40+ audio descriptor mappings
- [x] README with honest positioning

---

## To-Do List

### Sam's Tasks (8-10 hours)
| Task | Status | Priority | Notes |
|------|--------|----------|-------|
| Create before/after audio examples | Pending | CRITICAL | 3 pairs: bass, drums, mix |
| Record 60-sec demo video | Pending | CRITICAL | Show "make it warmer" working |

### Kai's Tasks (30-40 hours)
| Task | Status | Priority | Notes |
|------|--------|----------|-------|
| Create hero GIF | Pending | High | After Sam's recording |
| End-to-end test audio descriptors | Pending | High | Verify all 40+ work |
| Extend Note type for MPE | Pending | Medium | Add modulation params |
| Add MCP tools for expression | Pending | Medium | vibrato, slide, bend |
| Add expression descriptors | Pending | Medium | "vibrato", "soulful", etc. |

---

## Next Steps (Priority Order)

### Phase 1: Proof-Building (Required for HN Launch)

1. **Audio Examples** (Sam, 4-6h)
   - `bass_before.mp3` → `bass_after_warmer.mp3`
   - `drums_before.mp3` → `drums_after_punchy.mp3`
   - `mix_before.mp3` → `mix_after_polished.mp3`

2. **Demo Video** (Sam, 4h)
   - 60 seconds showing the "magic moment"
   - User types natural language → audio changes
   - A/B comparison

3. **Hero GIF** (Kai, 2h)
   - 15-second loop for README
   - Extract from Sam's video

4. **End-to-End Testing** (Kai, 4h)
   - Document which descriptors work
   - Note any failures

### Phase 2: MPE Integration (20-30h)

1. Extend Note type with modulation params
2. Add 5-8 MCP tools for Reaper MIDI expression
3. Add expression descriptors ("vibrato", "soulful", "breathy")
4. Update mixing agent to handle expression requests
5. Test with real Reaper projects

---

## Skeptical CTO Review Summary

**Verdict:** Not HN-ready without proof.

### Claims Removed from README:
- ~~"First production-ready"~~ → "Experimental prototype"
- ~~Compare to Sony LLM2Fx~~ → Don't mention
- ~~"600+ tools"~~ → Credit to @shiehn's total-reaper-mcp
- ~~"Proprietary knowledge base"~~ → "355 LOC of audio mappings"

### Critical Gaps:
- NO demo video (placeholder only)
- NO audio examples (examples/audio/ is empty)
- NO screenshots
- ZERO tests
- Audio descriptors unvalidated

---

## Revised HN Launch Strategy

**Title:** "Show HN: Browser DAW controlled by natural language (experimental Claude + Tone.js)"

**Key Angles:**
1. Lead with working demo video
2. Show before/after audio examples
3. Emphasize experimental/research nature
4. Acknowledge limitations upfront
5. Be honest about Reaper dependency

**Don't Lead With:**
- "First" or "production-ready"
- Comparisons to Sony research
- Generic "AI music" claims

---

## File Locations

| File | Purpose |
|------|---------|
| `/src/components/TimelineView.tsx` | Visual timeline (NEW) |
| `/src/services/bridgeClient.ts` | Reaper WebSocket sync |
| `/bridge/src/audioDescriptors.js` | 40+ audio term mappings |
| `/bridge/src/agents/` | Multi-agent system |
| `/README.md` | Honest positioning (UPDATED) |
| `/README_2025-12-02_v1.md` | Backup of original |

---

## Success Metrics

**Before Launch:**
- [ ] 3 before/after audio examples exist
- [ ] 60-second demo video shows magic moment
- [ ] Hero GIF in README
- [ ] README honestly positioned
- [ ] End-to-end test documented

**HN Success Indicators:**
- 100+ upvotes (front page threshold)
- Comments about audio descriptor approach
- GitHub stars spike
- Meaningful technical discussions

---

## Session Rules Established

1. **File Deletion:** Always get Sam's confirmation before deleting files
2. **File Versioning:** Create dated backups (filename_YYYY-MM-DD_v1.md) before modifying
3. **Honest Positioning:** No over-claims, experimental framing

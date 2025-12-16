# Continuity & Throughline Analysis

## The Problem

Currently, when generating files (especially `dialogue.md` and `screenplay.md`), the system has **no awareness** of previously generated content. This leads to:

1. **Character Name Inconsistencies**: LLM might use different names/variations
2. **Plot Discontinuities**: Screenplay scenes don't match the beats structure
3. **Dialogue Mismatches**: Character voices don't align with character profiles
4. **Context Loss**: As stories grow, LLM loses track of earlier decisions
5. **Chunky Output**: Scenes feel disconnected, lacking narrative flow

## Current Architecture Issues

- `generateAllFiles()` generates each file independently with only original input
- No context passing between file generations
- No story state management
- No cross-file validation
- No sequential dependency awareness

## Recommended Solutions

### Solution 1: Context Accumulation (Recommended)
**How it works**: Each file generation includes previously generated files as context.

**Implementation**:
- Generate files sequentially (idea → characters → world → beats → scenes → dialogue → screenplay)
- For each file, include relevant previous files in the prompt
- Extract key facts (character names, plot points) and maintain a "story state"

**Pros**: 
- Maintains continuity naturally
- LLM has full context
- Works with existing architecture

**Cons**:
- Larger context windows (higher token costs)
- Slower generation (sequential)

### Solution 2: Story State Extraction
**How it works**: Extract key facts from generated files and maintain a lightweight "story state" object.

**Implementation**:
- After each file generation, extract:
  - Character names, traits, relationships
  - Key plot points, beats
  - World rules, settings
  - Conflict threads
- Pass this condensed state to subsequent generations

**Pros**:
- Smaller context (lower costs)
- Fast generation
- Explicit continuity tracking

**Cons**:
- Requires extraction logic
- Might miss nuanced details

### Solution 3: Hybrid Approach (Best)
**How it works**: Combine both - use story state for structure, include full context for critical files.

**Implementation**:
- Generate idea, characters, world with full context
- Extract story state after these foundational files
- Use story state + relevant full files for beats, scenes
- Use story state + scenes + characters for dialogue/screenplay

### Solution 4: Chunking Strategy for Long Content
**How it works**: Break long screenplays/dialogue into scene-by-scene generation with context windows.

**Implementation**:
- Generate screenplay scene-by-scene
- Each scene includes:
  - Previous scene summary
  - Relevant character info
  - Current beat/plot point
  - Story state

**Pros**:
- Handles long stories
- Maintains context within scenes
- Prevents LLM degradation

**Cons**:
- More complex implementation
- Requires scene boundary detection

## Implementation Priority

1. **Immediate**: Context accumulation for sequential generation
2. **Short-term**: Story state extraction
3. **Medium-term**: Chunking for long content
4. **Long-term**: Cross-file validation and consistency checking


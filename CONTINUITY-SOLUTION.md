# Continuity Solution Implementation

## Problem Addressed

Your concern about LLM degradation and continuity issues in screenplay/dialogue generation has been addressed with a **context accumulation system**.

## What Was Implemented

### 1. Context Manager (`backend/services/contextManager.js`)
A new service that:
- **Tracks file dependencies**: Each file type knows which previous files it needs
- **Loads context**: Automatically loads previously generated/saved files
- **Extracts story state**: Creates a lightweight summary of key facts (character names, plot points, conflicts)
- **Builds context prompts**: Formats context for the LLM in a token-efficient way

### 2. Sequential Generation with Context
- Files are now generated **sequentially** (not in parallel)
- Each file has access to **all previously generated files**
- Context is automatically included in the AI prompt

### 3. File Dependencies
The system now understands which files depend on which:

```
idea.md          → No dependencies (foundation)
characters.md    → Needs: idea.md
world.md         → Needs: idea.md
beats.md         → Needs: idea.md, characters.md, world.md
scenes.md        → Needs: idea.md, characters.md, world.md, beats.md
dialogue.md      → Needs: idea.md, characters.md, scenes.md
screenplay.md    → Needs: idea.md, characters.md, world.md, beats.md, scenes.md
```

## How It Works

### For "Generate All Files" Mode:
1. Generate `idea.md` (no context needed)
2. Generate `characters.md` (with `idea.md` as context)
3. Generate `world.md` (with `idea.md` as context)
4. Generate `beats.md` (with `idea.md`, `characters.md`, `world.md` as context)
5. Generate `scenes.md` (with all previous files as context)
6. Generate `dialogue.md` (with character profiles and scenes as context)
7. Generate `screenplay.md` (with everything as context)

### For "Step-by-Step" Mode:
- When generating a single file, the system automatically loads any previously saved files from the `/story/` directory
- Context is included automatically

## Benefits

✅ **Character Name Consistency**: LLM sees exact character names from character profiles
✅ **Plot Continuity**: Screenplay scenes align with beats structure
✅ **Dialogue Consistency**: Character voices match their profiles
✅ **Throughline Maintenance**: Story state is tracked across all files
✅ **Reduced Chunkiness**: Context prevents disconnected scenes

## Token Efficiency

The system is smart about context:
- **Story State**: Lightweight summary (character names, key plot points)
- **Selective Context**: Only includes relevant sections for each file type
- **Truncation**: Long files are truncated to ~2000 chars to avoid token bloat

## Example Context Prompt

When generating `dialogue.md`, the LLM now receives:

```
CRITICAL: You have access to previously generated story files. You MUST maintain continuity:
- Use EXACT character names from the character profiles
- Align with established plot points and beats
- Follow world rules and settings already defined
- Ensure dialogue matches character voices
- Keep scenes consistent with the story structure
- Maintain the throughline and avoid creating disconnected chunks

ESTABLISHED CHARACTERS: John Smith, Sarah Jones, Dr. Chen
→ Use these EXACT character names. Do not create new names or variations.

KEY PLOT POINTS:
  1. John discovers the secret in Act I
  2. Sarah confronts him in Act II
  3. Final showdown in Act III

--- CHARACTER PROFILES (for voice consistency) ---
[Character details from characters.md]

--- SCENE STRUCTURE (for dialogue context) ---
[Scene details from scenes.md]
```

## Future Enhancements

The architecture supports:
1. **Chunking for long content**: Break screenplays into scene-by-scene generation
2. **Cross-file validation**: Check for consistency after generation
3. **Story state persistence**: Save story state separately for faster context loading
4. **Smart context selection**: Only include most relevant sections based on file type

## Testing Recommendations

1. Generate all files with a complex story
2. Check that character names are consistent across all files
3. Verify dialogue matches character profiles
4. Ensure screenplay scenes align with beats structure
5. Test regeneration of individual files (should maintain context)

## Notes

- Context loading is automatic - no changes needed to frontend
- Works with both "Generate All" and "Step-by-Step" modes
- Falls back gracefully if context files don't exist
- Token costs may increase slightly, but continuity is worth it


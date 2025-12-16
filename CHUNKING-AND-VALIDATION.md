# Chunking & Validation Implementation

## Overview

Two major enhancements have been added to address continuity and quality concerns:

1. **Scene-by-Scene Chunking** - Prevents LLM degradation in long screenplays/dialogue
2. **Cross-File Validation** - Ensures consistency across all generated files

---

## 1. Scene-by-Scene Chunking

### Problem Solved
- Long screenplays/dialogue can cause LLM to lose context
- Degradation in quality as content grows
- Disconnected scenes without proper flow

### Solution
The system now automatically chunks long screenplays and dialogue files into individual scenes, generating each scene with:
- **Previous scene context** - Knows what happened before
- **Current scene details** - Has the scene structure from scenes.md
- **Character context** - Maintains character voices
- **Story continuity** - Tracks the throughline

### How It Works

1. **Scene Extraction**: When generating `screenplay.md` or `dialogue.md`, the system extracts scenes from `scenes.md`
2. **Sequential Generation**: Each scene is generated one at a time
3. **Context Accumulation**: Each scene includes:
   - Summary of previous scene
   - Current scene details
   - Character profiles
   - Story state
4. **Combination**: All scenes are combined into a complete document

### Example Flow

```
Generate screenplay.md:
  ├─ Extract 10 scenes from scenes.md
  ├─ Generate Scene 1 (with idea, characters, world, beats context)
  ├─ Generate Scene 2 (with Scene 1 summary + context)
  ├─ Generate Scene 3 (with Scene 1-2 summary + context)
  ├─ ...
  └─ Combine all scenes into final screenplay.md
```

### Benefits

✅ **No LLM Degradation**: Each scene is generated with fresh context
✅ **Maintains Flow**: Previous scenes inform current scene
✅ **Character Consistency**: Character voices maintained across scenes
✅ **Throughline Preserved**: Story state tracked throughout

---

## 2. Cross-File Validation

### Problem Solved
- Character name inconsistencies
- Plot point misalignments
- Scene structure mismatches
- Dialogue-character mismatches

### Solution
A comprehensive validation system that checks:
- Character name consistency across all files
- Plot point alignment between beats and scenes
- Scene count consistency
- Dialogue-character matching
- Unexpected character names

### Validation Checks

#### Character Name Consistency
- Extracts character names from `characters.md`
- Checks all files for name usage
- Flags variations (e.g., "John" vs "John Smith")
- Reports unexpected character names

#### Plot Point Alignment
- Extracts plot points from `beats.md`
- Verifies scenes align with beats structure
- Checks for missing or extra scenes

#### Scene Structure
- Counts scenes in `scenes.md`
- Compares with screenplay scene count
- Flags mismatches

#### Dialogue-Character Matching
- Extracts character names from dialogue
- Verifies they exist in character profiles
- Flags unknown characters in dialogue

### Validation Results

The validation system returns:
- **Valid**: Boolean indicating overall validity
- **Summary**: Counts of issues, warnings, characters, scenes
- **Issues**: Critical problems that need fixing (errors)
- **Warnings**: Potential problems (warnings)

### Example Validation Output

```json
{
  "valid": false,
  "summary": {
    "totalIssues": 2,
    "totalWarnings": 3,
    "characterCount": 3,
    "sceneCount": 10,
    "plotPointCount": 9
  },
  "issues": [
    {
      "file": "screenplay",
      "type": "unexpected_character",
      "message": "Found unexpected character names: Bob. Expected: John, Sarah, Dr. Chen",
      "severity": "error"
    }
  ],
  "warnings": [
    {
      "file": "dialogue",
      "type": "character_name_variation",
      "message": "Character 'John Smith' appears with variations: John",
      "severity": "warning"
    }
  ]
}
```

---

## API Endpoints

### Validation

**POST `/api/validation/check`**
- Validates story files
- Accepts optional `files` object in body
- If no files provided, loads from `/story/` directory
- Returns validation results

**GET `/api/validation/summary`**
- Gets quick validation summary
- Loads files from disk
- Returns summary stats

---

## Frontend Integration

### ValidationPanel Component

A new component that:
- Automatically validates when content is generated
- Shows validation status (valid/invalid)
- Displays summary statistics
- Lists issues and warnings
- Allows manual re-validation

### Features

- **Auto-validation**: Validates 2 seconds after content changes
- **Visual indicators**: Color-coded status (green/red)
- **Detailed view**: Expandable details showing all issues
- **Summary stats**: Quick overview of validation state

---

## Usage

### Automatic Chunking

Chunking happens automatically when:
- Generating `screenplay.md` or `dialogue.md`
- `scenes.md` has been generated first
- Scenes are detected in `scenes.md`

No configuration needed - it just works!

### Manual Validation

1. Generate files (or load existing)
2. Validation panel appears automatically
3. Click "Re-validate" to check again
4. Review issues and warnings
5. Fix problems and re-validate

### Programmatic Validation

```javascript
import { validateStory } from './api';

// Validate with generated content
const result = await validateStory({
  idea: '...',
  characters: '...',
  // ... other files
});

// Or validate saved files (no parameters)
const result = await validateStory();
```

---

## Benefits Summary

### Chunking Benefits
✅ Prevents LLM degradation in long content
✅ Maintains scene-to-scene flow
✅ Preserves character consistency
✅ Keeps throughline intact

### Validation Benefits
✅ Catches inconsistencies early
✅ Identifies character name issues
✅ Verifies plot alignment
✅ Ensures dialogue-character matching
✅ Provides actionable feedback

---

## Future Enhancements

Potential improvements:
1. **Smart Scene Splitting**: Automatically split very long scenes
2. **Context Window Optimization**: Better token management
3. **Incremental Validation**: Validate as files are generated
4. **Auto-fix Suggestions**: Suggest fixes for common issues
5. **Validation Rules**: Customizable validation rules

---

## Technical Details

### Chunking Service
- `backend/services/chunkingService.js`
- Scene extraction and parsing
- Context building for each scene
- Scene combination logic

### Validation Service
- `backend/services/validationService.js`
- Cross-file consistency checking
- Character name extraction
- Plot point analysis
- Issue/warning generation

### API Routes
- `backend/routes/validation.js`
- Validation endpoints
- File loading logic

### Frontend Components
- `frontend/src/components/ValidationPanel.jsx`
- Validation UI
- Results display


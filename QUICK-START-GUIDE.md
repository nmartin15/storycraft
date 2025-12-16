# Quick Start Guide

## What is Quick Start?

**Quick Start** is a one-click feature that generates ALL story files at once from minimal input. It's designed to take a simple idea and expand it into a complete story framework.

## How It Works

### Input
You provide a **minimal story idea**, for example:
- "A detective in 1920s Chicago investigates murders"
- "Space explorer finds abandoned alien city"
- "Teenager discovers they can see ghosts"

### Output
The system generates **7 complete files** in sequence:

1. **idea.md** - Core story concept, expanded from your input
2. **characters.md** - Named characters with motivations, fears, secrets (created even if not mentioned)
3. **world.md** - World-building details, rules, conflicts (extrapolated from minimal input)
4. **beats.md** - Three-act story structure with plot beats
5. **scenes.md** - Scene-by-scene breakdown
6. **dialogue.md** - Dialogue drafts for key scenes
7. **screenplay.md** - Formatted screenplay content

### Key Features

✅ **Extrapolation**: If you don't mention characters, the AI creates compelling ones  
✅ **Complete Fields**: Every field gets filled in - no placeholders or "[...]"  
✅ **Context Accumulation**: Each file uses previous files as context for continuity  
✅ **Conflict-First**: Every file includes conflict elements  
✅ **Real Content**: Actual AI-generated story elements, not templates

## Setup Required

**IMPORTANT**: Quick Start requires an AI API key to work.

### Step 1: Get an API Key

Choose one:
- **OpenAI**: https://platform.openai.com/api-keys (recommended: `gpt-4o-mini` for cost-effectiveness)
- **Anthropic**: https://console.anthropic.com/ (recommended: `claude-3-5-sonnet`)

### Step 2: Configure

Create `backend/.env`:

```env
# Option A: OpenAI
OPENAI_API_KEY=sk-your-key-here
AI_API_TYPE=openai

# Option B: Anthropic
ANTHROPIC_API_KEY=sk-ant-your-key-here
AI_API_TYPE=anthropic
```

### Step 3: Restart Server

Restart the backend server for changes to take effect.

## What You'll See

### During Generation

- **Progress Indicator**: Real-time progress bar showing which file is being generated
- **Status Messages**: "Generating characters.md...", "Generating world.md...", etc.
- **Scene Progress**: For long files (screenplay, dialogue), shows scene-by-scene progress

### After Generation

- **All Files Listed**: In the file selector on the left
- **Auto-Saved**: Files are automatically saved to `/story/` directory
- **Ready to Edit**: Click any file to view and edit in the Markdown editor
- **Validation**: System checks for consistency across files
- **Export**: Download as ZIP or PDF

## Example Workflow

1. **Enter Input**: "A detective in 1920s Chicago investigates murders"
2. **Click Quick Start**: System generates all 7 files
3. **Review**: Check each file - characters have names, world has details, beats are structured
4. **Edit**: Refine any file using the Markdown editor
5. **Validate**: Check for consistency issues
6. **Export**: Download your complete story

## Troubleshooting

### "AI API Key Required" Message

**Problem**: No API key configured  
**Solution**: Follow setup steps above to add API key to `backend/.env`

### Placeholder Content

**Problem**: Files contain "[placeholder]" or empty fields  
**Solution**: 
- Check API key is valid
- Check API key has sufficient quota
- Try regenerating the file

### Generation Fails

**Problem**: Error during generation  
**Solution**:
- Check server logs for specific error
- Verify API key is correct
- Check internet connection
- Verify API account has credits/quota

### Slow Generation

**Problem**: Takes a long time  
**Solution**: This is normal! Generating 7 files with AI takes 1-3 minutes. The progress indicator shows real-time status.

## Tips

1. **Be Specific**: More detail in input = better output
   - Good: "Detective in 1920s Chicago investigates serial killer targeting jazz musicians"
   - Less Good: "Detective story"

2. **Start Simple**: You can always refine later
   - Quick Start gives you a foundation
   - Edit files to add your own details

3. **Use Context**: Later files use earlier ones
   - Characters from `characters.md` appear in `dialogue.md`
   - Beats from `beats.md` structure `scenes.md`

4. **Iterate**: Generate → Review → Edit → Regenerate
   - Don't expect perfection on first try
   - Use Step-by-Step mode to regenerate individual files

## Next Steps

After Quick Start:
- **Review** all generated files
- **Edit** files to match your vision
- **Validate** for consistency
- **Export** when ready
- **Regenerate** individual files if needed (Step-by-Step mode)


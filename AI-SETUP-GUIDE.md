# AI Setup Guide

## Quick Start: Enable Real AI Generation

To make Quick Start actually generate content (not placeholders), you need to configure an AI API key.

### Option 1: OpenAI (Recommended - Easiest)

1. **Get an API Key:**
   - Go to https://platform.openai.com/api-keys
   - Sign up or log in
   - Create a new API key
   - Copy the key (starts with `sk-...`)

2. **Create `.env` file in `backend/` directory:**
   ```
   AI_API_KEY=sk-your-key-here
   AI_API_TYPE=openai
   OPENAI_MODEL=gpt-4o-mini
   ```

3. **Restart the server**

### Option 2: Anthropic (Claude)

1. **Get an API Key:**
   - Go to https://console.anthropic.com/
   - Sign up or log in
   - Create a new API key
   - Copy the key

2. **Create `.env` file in `backend/` directory:**
   ```
   AI_API_KEY=sk-ant-your-key-here
   AI_API_TYPE=anthropic
   ANTHROPIC_MODEL=claude-3-5-sonnet-20241022
   ```

3. **Restart the server**

## What Happens After Setup

Once configured, Quick Start will:
- ✅ Analyze your story input
- ✅ Generate complete character profiles (even if not mentioned)
- ✅ Build a rich world (even if details are missing)
- ✅ Create story structure and beats
- ✅ Generate scenes, dialogue, and screenplay
- ✅ Fill in ALL fields with actual content (no placeholders)

## Cost Estimates

- **OpenAI GPT-4o-mini**: ~$0.15 per story (all 7 files)
- **Anthropic Claude 3.5 Sonnet**: ~$0.30 per story (all 7 files)

## Troubleshooting

If you see "AI API key not configured":
1. Check that `backend/.env` file exists
2. Verify the API key is correct
3. Make sure `AI_API_TYPE` matches your provider
4. Restart the server after creating/editing `.env`


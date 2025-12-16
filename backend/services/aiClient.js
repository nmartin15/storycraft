/**
 * AI Client Module
 * 
 * Handles all AI API interactions (OpenAI and Anthropic)
 * Provides unified interface with retry, timeout, and error handling
 */

import logger from './logger.js';
import config from './config.js';
import { withRetry } from './retry.js';
import { withTimeout } from './timeout.js';

/**
 * Generate content using AI API
 * @param {string} prompt - User prompt
 * @param {string} systemPrompt - System prompt
 * @param {string} fileType - File type being generated
 * @returns {Promise<string>} Generated content
 */
export async function generateWithAI(prompt, systemPrompt, fileType) {
  const apiType = config.ai.apiType;
  const apiKey = config.getApiKey();
  
  logger.entry('aiClient.generateWithAI', { 
    apiType, 
    hasApiKey: !!apiKey, 
    fileType, 
    promptLength: prompt.length 
  });
  
  // Use OpenAI API if configured
  if (apiType === 'openai' && apiKey) {
    logger.debug('aiClient.generateWithAI', 'Using OpenAI', { fileType });
    return await generateWithOpenAI(prompt, systemPrompt, fileType);
  }
  
  // Use Anthropic API if configured
  if (apiType === 'anthropic' && apiKey) {
    logger.debug('aiClient.generateWithAI', 'Using Anthropic', { fileType });
    return await generateWithAnthropic(prompt, systemPrompt, fileType);
  }
  
  // If no API key, provide helpful error with instructions
  logger.warn('aiClient.generateWithAI', 'No API key configured', { apiType, fileType });
  
  const errorMessage = `# ⚠️ AI API Key Required

To generate story content, please configure an AI API key:

## Quick Setup

1. **Create** \`backend/.env\` file
2. **Add** one of the following:

### Option A: OpenAI
\`\`\`
OPENAI_API_KEY=sk-your-key-here
AI_API_TYPE=openai
\`\`\`

### Option B: Anthropic (Claude)
\`\`\`
ANTHROPIC_API_KEY=sk-ant-your-key-here
AI_API_TYPE=anthropic
\`\`\`

3. **Restart** the server

## What You'll Get

Once configured, the AI will:
- ✅ Analyze your story input
- ✅ Generate complete character profiles
- ✅ Develop world-building details
- ✅ Create story structure and beats
- ✅ Write scene breakdowns
- ✅ Generate dialogue and screenplay content
- ✅ Fill in ALL fields (no placeholders!)

## Get API Keys

- OpenAI: https://platform.openai.com/api-keys
- Anthropic: https://console.anthropic.com/`;

  throw new Error('AI_API_KEY_REQUIRED: ' + errorMessage);
}

/**
 * Generate using OpenAI API
 */
async function generateWithOpenAI(prompt, systemPrompt, fileType) {
  try {
    logger.entry('aiClient.generateWithOpenAI', { 
      fileType, 
      promptLength: prompt.length, 
      model: config.ai.openaiModel 
    });
    
    const { default: OpenAI } = await import('openai');
    const apiKey = config.getApiKey();
    const openai = new OpenAI({ apiKey });
    
    logger.debug('aiClient.generateWithOpenAI', 'Before OpenAI API call', { 
      fileType, 
      model: config.ai.openaiModel 
    });
    
    const maxTokens = config.getTokenLimit(fileType);
    
    // Wrap API call with retry and timeout
    const response = await withRetry(
      () => withTimeout(
        openai.chat.completions.create({
          model: config.ai.openaiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: config.ai.temperature,
          max_tokens: maxTokens
        }),
        config.ai.timeout,
        `OpenAI API call for ${fileType}`
      ),
      {
        context: `OpenAI API call for ${fileType}`,
        maxRetries: config.ai.maxRetries,
        baseDelay: config.ai.retryDelay
      }
    );
    
    logger.info('aiClient.generateWithOpenAI', 'OpenAI API call successful', { 
      fileType, 
      responseLength: response.choices[0].message.content.length 
    });
    
    const generatedContent = response.choices[0].message.content;
    
    // Verify content was actually generated (not just template)
    if (!generatedContent || generatedContent.length < 100) {
      logger.warn('aiClient.generateWithOpenAI', 'Generated content too short', { 
        fileType, 
        contentLength: generatedContent?.length 
      });
      throw new Error('AI generated content is too short. Please try again.');
    }
    
    return generatedContent;
  } catch (error) {
    logger.error('aiClient.generateWithOpenAI', 'OpenAI API error', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name 
    });
    
    // Provide helpful error messages
    if (error.message.includes('API key') || error.message.includes('authentication')) {
      throw new Error('Invalid OpenAI API key. Please check your OPENAI_API_KEY in backend/.env');
    } else if (error.message.includes('rate limit') || error.message.includes('429')) {
      throw new Error('OpenAI API rate limit exceeded. The system will automatically retry with backoff.');
    } else if (error.message.includes('insufficient_quota') || error.message.includes('quota')) {
      const quotaError = `# ⚠️ OpenAI Quota Exceeded

Your OpenAI account has exceeded its quota or doesn't have billing set up.

## Solutions:

### Option 1: Add Billing to OpenAI Account
1. Go to: https://platform.openai.com/account/billing
2. Add a payment method
3. Add credits to your account
4. Try again

### Option 2: Use Anthropic (Claude) Instead
If you have an Anthropic API key:
1. Update \`backend/.env\`:
   \`\`\`
   ANTHROPIC_API_KEY=sk-ant-your-key-here
   AI_API_TYPE=anthropic
   \`\`\`
2. Comment out or remove the OpenAI lines
3. Restart the server

### Option 3: Check Your Usage
- View usage: https://platform.openai.com/usage
- Check billing: https://platform.openai.com/account/billing

**Note:** Free tier credits may have been exhausted. You'll need to add billing to continue.`;
      throw new Error(quotaError);
    }
    
    throw new Error(`OpenAI API error: ${error.message}`);
  }
}

/**
 * Generate using Anthropic API
 */
async function generateWithAnthropic(prompt, systemPrompt, fileType) {
  try {
    logger.entry('aiClient.generateWithAnthropic', { 
      fileType, 
      promptLength: prompt.length, 
      model: config.ai.anthropicModel 
    });
    
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const apiKey = config.getApiKey();
    const anthropic = new Anthropic({ apiKey });
    
    logger.debug('aiClient.generateWithAnthropic', 'Before Anthropic API call', { 
      fileType, 
      model: config.ai.anthropicModel 
    });
    
    const maxTokens = config.getTokenLimit(fileType);
    
    // Wrap API call with retry and timeout
    const response = await withRetry(
      () => withTimeout(
        anthropic.messages.create({
          model: config.ai.anthropicModel,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages: [
            { role: 'user', content: prompt }
          ]
        }),
        config.ai.timeout,
        `Anthropic API call for ${fileType}`
      ),
      {
        context: `Anthropic API call for ${fileType}`,
        maxRetries: config.ai.maxRetries,
        baseDelay: config.ai.retryDelay
      }
    );
    
    logger.info('aiClient.generateWithAnthropic', 'Anthropic API call successful', { 
      fileType, 
      responseLength: response.content[0].text.length 
    });
    
    const generatedContent = response.content[0].text;
    
    // Verify content was actually generated
    if (!generatedContent || generatedContent.length < 100) {
      logger.warn('aiClient.generateWithAnthropic', 'Generated content too short', { 
        fileType, 
        contentLength: generatedContent?.length 
      });
      throw new Error('AI generated content is too short. Please try again.');
    }
    
    return generatedContent;
  } catch (error) {
    logger.error('aiClient.generateWithAnthropic', 'Anthropic API error', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name 
    });
    
    // Provide helpful error messages
    if (error.message.includes('API key') || error.message.includes('authentication')) {
      throw new Error('Invalid Anthropic API key. Please check your ANTHROPIC_API_KEY in backend/.env');
    } else if (error.message.includes('rate limit')) {
      throw new Error('Anthropic API rate limit exceeded. The system will automatically retry with backoff.');
    }
    
    throw new Error(`Anthropic API error: ${error.message}`);
  }
}

/**
 * Get the system prompt for story generation
 */
export function getSystemPrompt() {
  return `You are an expert story consultant and writing coach with 20+ years of experience. Your job is to analyze story input and generate COMPLETE, DETAILED content that fills in ALL fields in the template structure.

CRITICAL REQUIREMENTS:
- DO NOT leave any fields blank or as placeholders
- EXTRAPOLATE and CREATE content for all required fields based on the story input
- If characters aren't mentioned, CREATE compelling characters that fit the story
- If world details are missing, BUILD a rich world that serves the story
- If story structure isn't clear, DEVELOP a compelling three-act structure
- Fill in EVERY field with actual content, not placeholders or brackets
- Be creative and detailed - expand on the input to create a complete story framework

Generate structured Markdown content that follows the template structure exactly, with ALL fields filled in with your professional analysis and creative development.`;
}

export default { generateWithAI, getSystemPrompt };


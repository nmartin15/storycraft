import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';
import config from './config.js';
import { generatePrompt } from './promptEngine.js';
import { generateWithAI, getSystemPrompt } from './aiClient.js';
import { validateContent } from './schemaValidator.js';
import { performanceMonitor } from './performanceMonitor.js';
import { withRetry } from './retry.js';
import { withTimeout } from './timeout.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEMPLATE_DIR = path.join(__dirname, '../templates');

// Template cache (in-memory)
const templateCache = new Map();

// Conflict field mappings for each file type
const CONFLICT_FIELDS = {
  'idea': 'Core Conflict',
  'characters': 'Conflict Hooks',
  'world': 'Systemic Conflicts',
  'beats': 'Conflict Driver',
  'scenes': 'Conflict/Obstacle',
  'onesheet': 'Central Conflict',
  'dialogue': 'Conflict Beat',
  'screenplay': 'Conflict Beat'
};

/**
 * Load template for a given file type (with caching)
 */
export async function loadTemplate(fileType) {
  logger.entry('loadTemplate', { fileType });
  
  // Check cache first
  if (config.cache.enabled && templateCache.has(fileType)) {
    logger.debug('loadTemplate', 'Template cache hit', { fileType });
    performanceMonitor.recordCache(true);
    return templateCache.get(fileType);
  }
  
  performanceMonitor.recordCache(false);
  
  const templatePath = path.join(TEMPLATE_DIR, `${fileType}.md.template`);
  logger.debug('loadTemplate', 'Loading template from disk', { fileType, templatePath });
  
  try {
    const template = await fs.readFile(templatePath, 'utf-8');
    
    // Cache the template
    if (config.cache.enabled) {
      // Simple LRU: if cache is too large, clear oldest entries
      if (templateCache.size >= config.cache.maxSize) {
        const firstKey = templateCache.keys().next().value;
        templateCache.delete(firstKey);
      }
      templateCache.set(fileType, template);
    }
    
    logger.info('loadTemplate', 'Template loaded successfully', { 
      fileType, 
      templateLength: template.length,
      cached: config.cache.enabled
    });
    
    return template;
  } catch (error) {
    logger.error('loadTemplate', 'Template load error', { 
      fileType, 
      error: error.message, 
      code: error.code 
    });
    throw error;
  }
}

// Note: generatePrompt is now imported from promptEngine.js
// All prompt generation logic has been moved to promptEngine.js

/**
 * Generate Markdown content from freeform input using AI
 * @param {string} fileType - Type of file to generate
 * @param {string} input - Original or edited input
 * @param {boolean} isRegeneration - Whether this is a regeneration
 * @param {Object} context - Story context from previous files (optional)
 */
export async function generateMarkdown(fileType, input, isRegeneration = false, context = null) {
  logger.entry('generateMarkdown', { 
    fileType, 
    inputLength: input?.length, 
    isRegeneration, 
    hasContext: !!context 
  });
  
  try {
    const template = await loadTemplate(fileType);
    const prompt = await generatePrompt(fileType, input, template, isRegeneration, context);
    
    logger.debug('generateMarkdown', 'Before generateWithAI call', { 
      fileType, 
      promptLength: prompt?.length 
    });
    
    // Call AI to generate content
    const systemPrompt = getSystemPrompt();
    const generatedContent = await generateWithAI(prompt, systemPrompt, fileType);
    
    logger.info('generateMarkdown', 'After generateWithAI call', { 
      fileType, 
      contentLength: generatedContent?.length,
      hasPlaceholders: generatedContent?.includes('[placeholder]') || generatedContent?.includes('[')
    });
    
    // Validate content structure
    const validation = validateContent(fileType, generatedContent);
    if (!validation.valid && validation.missing.length > 0) {
      logger.warn('generateMarkdown', 'Content missing required sections', {
        fileType,
        missing: validation.missing
      });
      // Continue anyway - conflict enforcer may add missing sections
    }
    
    // Ensure conflict field is present
    const { conflictEnforcer } = await import('./conflictEnforcer.js');
    const enforcedContent = await conflictEnforcer(fileType, generatedContent, template);
    
    // Final validation after conflict enforcement
    const finalValidation = validateContent(fileType, enforcedContent);
    if (!finalValidation.valid) {
      logger.warn('generateMarkdown', 'Content still missing sections after enforcement', {
        fileType,
        missing: finalValidation.missing
      });
    }
    
    logger.exit('generateMarkdown', { 
      fileType, 
      finalLength: enforcedContent?.length,
      validationPassed: finalValidation.valid
    });
    return enforcedContent;
  } catch (error) {
    logger.error('generateMarkdown', 'Error in generateMarkdown', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name,
      isApiKeyError: error.message?.includes('AI_API_KEY_REQUIRED')
    });
    
    // If it's an API key error, return the helpful message as content
    if (error.message && error.message.includes('AI_API_KEY_REQUIRED')) {
      return error.message.replace('AI_API_KEY_REQUIRED: ', '');
    }
    
    throw error;
  }
}

// Note: AI client functions are now in aiClient.js module
// This keeps templateEngine.js focused on orchestration

/**
 * Generate all files at once with context accumulation
 * Files are generated sequentially, with each file having access to previously generated files
 * This ensures continuity, especially for dialogue and screenplay files
 * @param {string} input - Story input
 * @param {string} clientId - Optional client ID for progress tracking
 */
export async function generateAllFiles(input, clientId = null, options = {}) {
  logger.entry('generateAllFiles', {
    inputLength: input?.length,
    hasClientId: !!clientId,
    options 
  });
  
  const { getFileOrder, loadContext } = await import('./contextManager.js');
  const { progressTracker } = await import('./progressTracker.js');
  const fileTypes = getFileOrder(); // ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay']
  
  // Stop before screenplay by default (can be overridden with options.includeScreenplay)
  const stopBeforeScreenplay = options.includeScreenplay !== true;
  const filesToGenerate = stopBeforeScreenplay 
    ? fileTypes.filter(ft => ft !== 'screenplay')
    : fileTypes;
  
  const results = {};
  
  // Generate files sequentially to maintain context
  for (let i = 0; i < filesToGenerate.length; i++) {
    const fileType = filesToGenerate[i];
    
    // Send progress update (with delay to ensure SSE connection is established)
    if (clientId) {
      logger.debug('generateAllFiles', 'Before sending progress', { 
        clientId, 
        fileType, 
        current: i + 1, 
        total: filesToGenerate.length 
      });
      
      // Wait for SSE connection to be established (especially on first file)
      if (i === 0) {
        // Wait longer and check if client is registered
        let attempts = 0;
        const maxAttempts = 10;
        while (!progressTracker.hasClient(clientId) && attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 200));
          attempts++;
        }
        
        if (!progressTracker.hasClient(clientId)) {
          logger.warn('generateAllFiles', 'SSE client not registered after waiting', { 
            clientId, 
            attempts 
          });
        } else {
          logger.debug('generateAllFiles', 'SSE client registered', { 
            clientId, 
            attempts 
          });
        }
      }
      
      // Send progress update (current file number, total files)
      const currentFile = i + 1;
      const totalFiles = filesToGenerate.length;
      const progressPercent = Math.round((currentFile / totalFiles) * 100);
      console.log(`[generateAllFiles] Sending progress: ${currentFile}/${totalFiles} = ${progressPercent}% for ${fileType}`);
      progressTracker.sendFileProgress(clientId, fileType, currentFile, totalFiles, `Generating ${fileType}...`);
    }
    
    // Add delay between API calls to avoid rate limiting (except for first file)
    if (i > 0) {
      const delayMs = options.apiDelay || config.delays.apiDelay;
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
    
    logger.debug('generateAllFiles', 'Before generating file', { 
      fileType, 
      completedCount: Object.keys(results).length 
    });
    
    try {
      // Load context from previously generated files
      const context = await loadContext(fileType, results);
      
      logger.info('generateAllFiles', 'Generating file with context', { 
        fileType, 
        contextFiles: Object.keys(context.files || {}) 
      });
      
      // Use chunking for long screenplays/dialogue if scenes are available
      if ((fileType === 'screenplay' || fileType === 'dialogue') && results.scenes) {
        const { extractScenes, generateChunkedContent } = await import('./chunkingService.js');
        const scenes = extractScenes(results.scenes);
        
        if (scenes.length > 0) {
          logger.info('generateAllFiles', 'Using chunking', { 
            fileType, 
            sceneCount: scenes.length 
          });
          
          results[fileType] = await generateChunkedContent(
            fileType,
            input,
            context,
            scenes,
            clientId, // Pass clientId for progress updates
            async (ft, inp, ctx, scene) => {
              // Add delay between scene generations to avoid rate limiting
              if (scene && scene.number > 1) {
                const sceneDelay = options.sceneDelay || config.delays.sceneDelay;
                await new Promise(resolve => setTimeout(resolve, sceneDelay));
              }
              
              // Generate a single scene with scene-specific context
              if (scene) {
                const { buildSceneContextPrompt } = await import('./chunkingService.js');
                const scenePrompt = buildSceneContextPrompt(ft, ctx, scene);
                // Modify input to include scene-specific context
                const sceneInput = `${inp}\n\n${scenePrompt}\n\nScene Details:\n${scene.content}`;
                return await generateMarkdown(ft, sceneInput, false, ctx);
              }
              return await generateMarkdown(ft, inp, false, ctx);
            },
            {
              maxRetries: options.chunkMaxRetries || 2,
              retryDelay: options.chunkRetryDelay || 1000,
              parallelLimit: options.chunkParallelLimit || 1,
              allowParallel: options.allowChunkParallel || false
            }
          );
        } else {
          // No scenes to chunk, generate normally
          results[fileType] = await generateMarkdown(fileType, input, false, context);
        }
      } else {
        // Generate normally for other file types
        results[fileType] = await generateMarkdown(fileType, input, false, context);
      }
      
      logger.info('generateAllFiles', 'File generated successfully', { 
        fileType, 
        contentLength: results[fileType]?.length, 
        hasContext: !!context 
      });
    } catch (error) {
      logger.error('generateAllFiles', 'Error generating file in loop', { 
        fileType, 
        error: error.message, 
        errorType: error.constructor.name 
      });
      results[fileType] = `# Error generating ${fileType}\n\n${error.message}`;
    }
  }
  
  logger.info('generateAllFiles', 'Generation complete', { 
    resultsCount: Object.keys(results).length, 
    fileTypes: filesToGenerate 
  });
  
  // Send completion message
  if (clientId) {
    const completionMessage = stopBeforeScreenplay 
      ? { files: results, message: 'Generation complete (screenplay skipped - use Step-by-Step to generate it separately)' }
      : { files: results };
    progressTracker.sendComplete(clientId, completionMessage);
  }
  
  return results;
}

import express from 'express';
import { generateMarkdown, generateAllFiles } from '../services/templateEngine.js';
import { tierBasedLimiter } from '../middleware/rateLimiter.js';
import { loadContext } from '../services/contextManager.js';
import { validateFileType, FILE_DEPENDENCIES, getDependencies } from '../services/storyConfig.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import logger from '../services/pinoLogger.js';
import config from '../services/config.js';
import { createHash } from 'crypto';

const router = express.Router();

// Apply rate limiting to all generation routes
router.use(tierBasedLimiter);

/**
 * Generate ETag for caching
 * @param {string} fileType - File type
 * @param {string} input - Input text
 * @returns {string} - ETag value
 */
function generateETag(fileType, input) {
  const hash = createHash('md5').update(`${fileType}:${input}`).digest('hex');
  return `"${hash}"`;
}

/**
 * Validate context object structure
 * @param {Object} context - Context object to validate
 * @returns {boolean} - True if valid
 */
function validateContext(context) {
  if (!context || typeof context !== 'object') {
    return false;
  }
  
  // Context should have files property (optional)
  if (context.files && typeof context.files !== 'object') {
    return false;
  }
  
  // Validate file contents are strings
  if (context.files) {
    for (const [fileType, content] of Object.entries(context.files)) {
      if (typeof content !== 'string') {
        return false;
      }
    }
  }
  
  return true;
}

/**
 * Extract character names from characters.md content
 * @param {string} charactersContent - Content of characters.md
 * @returns {Array<string>} - Array of character names
 */
function extractCharacterNames(charactersContent) {
  if (!charactersContent) return [];
  
  const names = [];
  const nameRegex = /### Name\s*\n([^\n]+)/gi;
  let match;
  
  while ((match = nameRegex.exec(charactersContent)) !== null) {
    const name = match[1].trim();
    if (name && !name.startsWith('[') && name.length > 0) {
      names.push(name);
    }
  }
  
  return names;
}

/**
 * Find unknown character names in content
 * @param {string} content - Content to check
 * @param {Array<string>} knownNames - Array of known character names
 * @returns {Array<string>} - Array of unknown character names
 */
function findUnknownCharacters(content, knownNames) {
  if (!content || knownNames.length === 0) return [];
  
  const unknownNames = [];
  const knownNamesSet = new Set(knownNames.map(n => n.toLowerCase()));
  const wordRegex = /\b([A-Z][a-z]+)\b/g;
  const wordCounts = new Map();
  let match;
  
  while ((match = wordRegex.exec(content)) !== null) {
    const word = match[1];
    if (word.length > 2) {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }
  }
  
  // Check for unknown character names
  const commonWords = new Set(['the', 'and', 'but', 'for', 'with', 'from', 'that', 'this', 'Scene', 'Act', 'INT', 'EXT']);
  for (const [word, count] of wordCounts.entries()) {
    if (count >= 2 && !knownNamesSet.has(word.toLowerCase()) && !commonWords.has(word)) {
      unknownNames.push(word);
    }
  }
  
  return unknownNames;
}

/**
 * Merge frontend-provided context with loaded context
 * Frontend context takes precedence for files it provides
 * @param {Object} frontendContext - Context from request body
 * @param {Object} loadedContext - Context loaded from disk
 * @returns {Promise<Object>} - Merged context
 */
async function mergeContext(frontendContext, loadedContext) {
  if (!frontendContext || !frontendContext.files || Object.keys(frontendContext.files).length === 0) {
    return loadedContext;
  }
  
  // Start with loaded context
  const merged = {
    ...loadedContext,
    files: { ...loadedContext.files }
  };
  
  // Override with frontend-provided files
  for (const [fileType, content] of Object.entries(frontendContext.files)) {
    if (content && typeof content === 'string') {
      merged.files[fileType] = content;
    }
  }
  
  // Re-extract story state from merged files
  if (Object.keys(merged.files).length > 0) {
    const { extractStoryState } = await import('../services/contextManager.js');
    merged.storyState = extractStoryState(merged.files);
  }
  
  return merged;
}

/**
 * Generate a single file type
 * POST /api/generate/single
 * Body: { 
 *   fileType: 'idea', 
 *   input: 'freeform text',
 *   isRegeneration: false,
 *   context: { files: { idea: '...', characters: '...' } } // Optional
 * }
 */
router.post('/single', asyncHandler(async (req, res) => {
  const requestLogger = req.logger || logger;
  const requestId = req.id || 'unknown';
  
  requestLogger.debug({
    requestId,
    hasFileType: !!req.body.fileType,
    hasInput: !!req.body.input,
    hasContext: !!req.body.context,
    inputLength: req.body.input?.length,
    contextFiles: req.body.context?.files ? Object.keys(req.body.context.files) : []
  }, 'POST /single request received');
  
  const { fileType, input, isRegeneration, context: frontendContext } = req.body;
  
  // Validate required fields
  if (!fileType || !input) {
    requestLogger.warn({ requestId, fileType, hasInput: !!input }, 'Missing required fields');
    return res.status(400).json({ 
      success: false,
      error: 'Missing required fields: fileType and input' 
    });
  }
  
  // Validate input type and content
  if (typeof input !== 'string' || input.trim().length === 0) {
    requestLogger.warn({ requestId, inputType: typeof input }, 'Invalid input type');
    return res.status(400).json({ 
      success: false,
      error: 'Input must be a non-empty string' 
    });
  }
  
  // Validate file type using storyConfig
  try {
    validateFileType(fileType);
  } catch (error) {
    requestLogger.warn({ requestId, fileType, error: error.message }, 'Invalid file type');
    return res.status(400).json({ 
      success: false,
      error: error.message
    });
  }
  
  // Validate context if provided
  if (frontendContext && !validateContext(frontendContext)) {
    requestLogger.warn({ requestId }, 'Invalid context structure');
    return res.status(400).json({ 
      success: false,
      error: 'Invalid context structure. Context must be an object with optional "files" property containing fileType-content pairs.'
    });
  }
  
  // Dependency validation
  const requiredDeps = getDependencies(fileType);
  const providedDeps = frontendContext?.files ? Object.keys(frontendContext.files) : [];
  const missingDeps = requiredDeps.filter(d => !providedDeps.includes(d));
  
  requestLogger.debug({
    requestId,
    fileType,
    isRegeneration: !!isRegeneration,
    hasFrontendContext: !!frontendContext,
    frontendContextFiles: providedDeps,
    requiredDeps,
    missingDeps
  }, 'Starting generation');
  
  // Load context from disk (for any missing dependencies)
  const loadedContext = await loadContext(fileType, frontendContext?.files || {});
  
  // Check if we still have missing dependencies after loading from disk
  const availableDeps = Object.keys(loadedContext.files || {});
  const stillMissing = requiredDeps.filter(d => !availableDeps.includes(d));
  
  // Warn if dependencies are missing (but don't block - allow generation with incomplete context)
  const warnings = [];
  if (stillMissing.length > 0) {
    requestLogger.warn({
      requestId,
      fileType,
      missingDeps: stillMissing,
      availableDeps,
      requiredDeps
    }, 'Generating with incomplete context');
    warnings.push(`Missing context dependencies: ${stillMissing.join(', ')}`);
  }
  
  // Merge frontend context with loaded context (frontend takes precedence)
  const context = await mergeContext(frontendContext, loadedContext);
  
  // Log context usage
  requestLogger.debug({
    requestId,
    fileType,
    contextSources: {
      frontend: providedDeps,
      disk: Object.keys(loadedContext.files || {}).filter(d => !providedDeps.includes(d)),
      merged: Object.keys(context.files || {})
    },
    dependencies: requiredDeps,
    warnings: warnings.length > 0 ? warnings : undefined
  }, 'Context merge complete');
  
  // Generate markdown
  const markdown = await generateMarkdown(
    fileType, 
    input, 
    isRegeneration || false, 
    context
  );
  
  // Validate generated content
  if (!markdown || typeof markdown !== 'string') {
    requestLogger.error({
      requestId,
      fileType,
      markdownType: typeof markdown
    }, 'Invalid markdown generated');
    throw new Error('Generated content is invalid');
  }
  
  requestLogger.info({
    requestId,
    fileType,
    markdownLength: markdown.length,
    contextFilesCount: Object.keys(context.files || {}).length
  }, 'Generation successful');
  
  // Set caching headers for non-regenerations
  if (!isRegeneration) {
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('ETag', generateETag(fileType, input));
  }
  
  res.setHeader('Content-Type', 'application/json');
  res.json({
    success: true,
    fileType,
    content: markdown,
    contextUsed: Object.keys(context.files || {}),
    dependencies: requiredDeps,
    warnings: warnings.length > 0 ? warnings : undefined
  });
}));

/**
 * Cascade generation - regenerate a file and all files that depend on it
 * POST /api/generate/cascade
 * Body: {
 *   fileType: 'characters',
 *   input: 'freeform text',
 *   context: { files: {...} } // Optional
 * }
 */
router.post('/cascade', asyncHandler(async (req, res) => {
  const requestLogger = req.logger || logger;
  const requestId = req.id || 'unknown';
  
  const { fileType, input, context: frontendContext } = req.body;
  
  // Validate required fields
  if (!fileType || !input) {
    requestLogger.warn({ requestId, fileType, hasInput: !!input }, 'Missing required fields');
    return res.status(400).json({ 
      success: false,
      error: 'Missing required fields: fileType and input' 
    });
  }
  
  // Validate file type
  try {
    validateFileType(fileType);
  } catch (error) {
    requestLogger.warn({ requestId, fileType, error: error.message }, 'Invalid file type');
    return res.status(400).json({ 
      success: false,
      error: error.message
    });
  }
  
  requestLogger.info({
    requestId,
    fileType,
    hasContext: !!frontendContext,
    contextFiles: frontendContext?.files ? Object.keys(frontendContext.files) : []
  }, 'POST /cascade request received');
  
  // Find files that depend on this file type
  const affected = Object.keys(FILE_DEPENDENCIES)
    .filter(ft => FILE_DEPENDENCIES[ft].includes(fileType));
  
  requestLogger.debug({
    requestId,
    fileType,
    affectedFiles: affected
  }, 'Affected files identified');
  
  // Load initial context
  const loadedContext = await loadContext(fileType, frontendContext?.files || {});
  let context = await mergeContext(frontendContext, loadedContext);
  
  // Generate the primary file
  const results = {};
  const markdown = await generateMarkdown(fileType, input, false, context);
  results[fileType] = markdown;
  
  // Update context with newly generated file
  context = {
    ...context,
    files: {
      ...context.files,
      [fileType]: markdown
    }
  };
  
  // Re-extract story state
  if (Object.keys(context.files).length > 0) {
    const { extractStoryState } = await import('../services/contextManager.js');
    context.storyState = extractStoryState(context.files);
  }
  
  requestLogger.debug({
    requestId,
    fileType,
    primaryGenerated: true
  }, 'Primary file generated');
  
  // Regenerate each affected file
  for (const affectedFile of affected) {
    // Only regenerate if the file exists in context
    if (!context.files[affectedFile]) {
      requestLogger.debug({
        requestId,
        affectedFile,
        reason: 'File not in context'
      }, 'Skipping affected file');
      continue;
    }
    
    // Check if all dependencies are available
    const requiredDeps = getDependencies(affectedFile);
    const availableDeps = Object.keys(context.files || {});
    const missingDeps = requiredDeps.filter(d => !availableDeps.includes(d));
    
    if (missingDeps.length > 0) {
      requestLogger.warn({
        requestId,
        affectedFile,
        missingDeps
      }, 'Skipping affected file - missing dependencies');
      continue;
    }
    
    try {
      requestLogger.debug({
        requestId,
        affectedFile
      }, 'Regenerating affected file');
      
      const affectedMarkdown = await generateMarkdown(
        affectedFile,
        input,
        false,
        context
      );
      
      results[affectedFile] = affectedMarkdown;
      
      // Update context for next iteration
      context.files[affectedFile] = affectedMarkdown;
      if (Object.keys(context.files).length > 0) {
        const { extractStoryState } = await import('../services/contextManager.js');
        context.storyState = extractStoryState(context.files);
      }
    } catch (error) {
      requestLogger.error({
        requestId,
        affectedFile,
        error: error.message
      }, 'Failed to regenerate affected file');
      // Continue with other files even if one fails
    }
  }
  
  requestLogger.info({
    requestId,
    fileType,
    filesGenerated: Object.keys(results).length,
    affectedFiles: affected.length
  }, 'Cascade generation complete');
  
  res.json({
    success: true,
    files: results,
    primaryFile: fileType,
    affectedFiles: affected.filter(ft => results[ft])
  });
}));

/**
 * Validate story consistency
 * POST /api/generate/validate
 * Body: {
 *   files: { idea: '...', characters: '...', ... }
 * }
 */
router.post('/validate', asyncHandler(async (req, res) => {
  const requestLogger = req.logger || logger;
  const requestId = req.id || 'unknown';
  
  const { files } = req.body;
  
  if (!files || typeof files !== 'object') {
    requestLogger.warn({ requestId }, 'Missing files in request');
    return res.status(400).json({ 
      success: false,
      error: 'Missing required field: files (object with fileType-content pairs)' 
    });
  }
  
  requestLogger.debug({
    requestId,
    fileCount: Object.keys(files).length,
    fileTypes: Object.keys(files)
  }, 'POST /validate request received');
  
  const issues = [];
  
  // Extract character names
  const characterNames = files.characters ? extractCharacterNames(files.characters) : [];
  
  // Check character consistency in dialogue and screenplay
  ['dialogue', 'screenplay'].forEach(type => {
    if (files[type]) {
      const unknown = findUnknownCharacters(files[type], characterNames);
      if (unknown.length > 0) {
        issues.push({
          file: type,
          type: 'unknown_character',
          names: unknown,
          severity: 'warning'
        });
      }
    }
  });
  
  // Check missing dependencies
  for (const [fileType, content] of Object.entries(files)) {
    if (!content || typeof content !== 'string') continue;
    
    try {
      validateFileType(fileType);
    } catch {
      continue; // Skip invalid file types
    }
    
    const deps = getDependencies(fileType);
    const missing = deps.filter(d => !files[d]);
    
    if (missing.length > 0) {
      issues.push({
        file: fileType,
        type: 'missing_dependency',
        dependencies: missing,
        severity: 'error'
      });
    }
  }
  
  // Check plot alignment between beats and scenes
  if (files.beats && files.scenes) {
    const actMatches = files.beats.match(/## Act ([I\d]+)/gi) || [];
    const knownActs = new Set(actMatches.map(m => {
      const match = m.match(/## Act ([I\d]+)/i);
      return match ? match[1] : null;
    }).filter(Boolean));
    
    const sceneActRefs = files.scenes.match(/Act [I\d]+/gi) || [];
    sceneActRefs.forEach(ref => {
      const actMatch = ref.match(/Act ([I\d]+)/i);
      if (actMatch && !knownActs.has(actMatch[1])) {
        issues.push({
          file: 'scenes',
          type: 'plot_mismatch',
          message: `Scene references ${ref} which is not in story beats`,
          severity: 'error'
        });
      }
    });
  }
  
  requestLogger.info({
    requestId,
    issuesCount: issues.length,
    fileCount: Object.keys(files).length
  }, 'Validation complete');
  
  res.json({
    success: true,
    issues,
    valid: issues.length === 0,
    summary: {
      totalFiles: Object.keys(files).length,
      issuesCount: issues.length,
      errors: issues.filter(i => i.severity === 'error').length,
      warnings: issues.filter(i => i.severity === 'warning').length
    }
  });
}));

/**
 * Generate all files at once
 * POST /api/generate/all
 * Body: { 
 *   input: 'freeform text',
 *   clientId: 'optional-client-id',
 *   includeScreenplay: false
 * }
 */
router.post('/all', asyncHandler(async (req, res) => {
  const requestLogger = req.logger || logger;
  const requestId = req.id || 'unknown';
  
  const { input, clientId, includeScreenplay = false } = req.body;
  
  // Validate input
  if (!input) {
    requestLogger.warn({ requestId }, 'Missing input field');
    return res.status(400).json({ 
      success: false,
      error: 'Missing required field: input' 
    });
  }
  
  if (typeof input !== 'string' || input.trim().length === 0) {
    requestLogger.warn({ requestId, inputType: typeof input }, 'Invalid input type');
    return res.status(400).json({ 
      success: false,
      error: 'Input must be a non-empty string' 
    });
  }
  
  requestLogger.info({
    requestId,
    hasClientId: !!clientId,
    includeScreenplay,
    inputLength: input.length
  }, 'POST /all request received');
  
  // If clientId provided, start generation asynchronously and return immediately
  if (clientId) {
    // Return immediately so client can establish SSE connection
    res.json({
      success: true,
      message: 'Generation started. Progress updates via SSE.',
      clientId
    });
    
    // Start generation asynchronously (don't await)
    const options = {
      includeScreenplay,
      apiDelay: config.delays.apiDelay,
      sceneDelay: config.delays.sceneDelay
    };
    
    requestLogger.debug({
      requestId,
      clientId,
      options
    }, 'Starting async generation');
    
    console.log(`[generate route] Starting async generation for clientId: ${clientId}`);
    generateAllFiles(input, clientId, options).catch(async (error) => {
      requestLogger.error({
        requestId,
        clientId,
        error: error.message,
        errorType: error.constructor.name,
        stack: error.stack
      }, 'Async generation error');
      
      const { progressTracker } = await import('../services/progressTracker.js');
      progressTracker.sendError(clientId, error);
    });
    
    return; // Exit early
  }
  
  // If no clientId, generate synchronously and return results
  const options = {
    includeScreenplay,
    apiDelay: config.delays.apiDelay,
    sceneDelay: config.delays.sceneDelay
  };
  
  requestLogger.debug({ requestId, options }, 'Starting synchronous generation');
  
  const files = await generateAllFiles(input, null, options);
  
  // Validate that all expected files were generated (screenplay may be skipped)
  const expectedFiles = includeScreenplay 
    ? ['idea', 'characters', 'world', 'beats', 'scenes', 'onesheet', 'dialogue', 'screenplay']
    : ['idea', 'characters', 'world', 'beats', 'scenes', 'onesheet', 'dialogue'];
  const missingFiles = expectedFiles.filter(f => !files[f]);
  
  if (missingFiles.length > 0) {
    requestLogger.warn({
      requestId,
      missingFiles,
      expectedCount: expectedFiles.length,
      generatedCount: Object.keys(files).length
    }, 'Some files failed to generate');
  }
  
  requestLogger.info({
    requestId,
    filesGenerated: Object.keys(files).length,
    includeScreenplay
  }, 'Generation complete');
  
  res.json({
    success: true,
    files
  });
}));

export default router;

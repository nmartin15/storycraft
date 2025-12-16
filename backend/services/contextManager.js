import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  FILE_DEPENDENCIES,
  getDependencies,
  getFileOrder,
  validateFileType,
  MAX_CONTEXT_CHARS
} from './storyConfig.js';
import logger from './pinoLogger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.join(__dirname, '../../story');

// Debug mode flag
const DEBUG_CONTEXT = process.env.DEBUG_CONTEXT === 'true' || process.env.DEBUG_CONTEXT === '1';

// File read cache (in-memory)
const fileCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Cache entry structure
 */
class CacheEntry {
  constructor(content, timestamp) {
    this.content = content;
    this.timestamp = timestamp;
  }

  isExpired() {
    return Date.now() - this.timestamp > CACHE_TTL;
  }
}

/**
 * Read file with retries and caching
 * @param {string} filePath - Path to file
 * @param {number} maxRetries - Maximum retry attempts (default: 3)
 * @returns {Promise<string>} - File content
 */
async function readFileWithRetry(filePath, maxRetries = 3) {
  const cacheKey = filePath;
  
  // Check cache first
  const cached = fileCache.get(cacheKey);
  if (cached && !cached.isExpired()) {
    logger.debug({ filePath }, 'Cache hit');
    return cached.content;
  }

  // Try to read file with retries
  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (!(await fs.pathExists(filePath))) {
        throw new Error(`File does not exist: ${filePath}`);
      }

      const content = await fs.readFile(filePath, 'utf-8');
      
      // Cache the result
      fileCache.set(cacheKey, new CacheEntry(content, Date.now()));
      
      logger.debug({
        filePath,
        attempt,
        size: content.length
      }, 'File loaded');
      
      return content;
    } catch (error) {
      lastError = error;
      logger.warn({
        filePath,
        attempt,
        maxRetries,
        error: error.message
      }, 'File read attempt failed');
      
      // Wait before retry (exponential backoff)
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 100 * attempt));
      }
    }
  }

  throw new Error(
    `Failed to read file after ${maxRetries} attempts: ${filePath}. Last error: ${lastError.message}`
  );
}

/**
 * Clear file cache (useful for testing or when files are updated externally)
 */
export function clearFileCache() {
  fileCache.clear();
  logger.debug({}, 'File cache cleared');
}

/**
 * Load context from previously generated files
 * @param {string} fileType - The file type being generated
 * @param {Object} generatedFiles - Already generated files in this session
 * @returns {Object} - Context object with relevant file contents
 */
export async function loadContext(fileType, generatedFiles = {}) {
  // Validate file type
  validateFileType(fileType);

  const dependencies = getDependencies(fileType);
  const context = {
    originalInput: null,
    files: {},
    storyState: null
  };

  const loadStats = {
    fromMemory: 0,
    fromDisk: 0,
    missing: 0
  };

  // Load from generated files (in-memory) first, then from saved files
  for (const dep of dependencies) {
    const filename = `${dep}.md`;
    
    // Check in-memory generated files first
    if (generatedFiles[dep]) {
      context.files[dep] = generatedFiles[dep];
      loadStats.fromMemory++;
      logger.debug({ fileType, dependency: dep }, 'Loaded from memory');
      continue;
    }
    
    // Fall back to saved files
    const filePath = path.join(STORY_DIR, filename);
    try {
      const content = await readFileWithRetry(filePath);
      context.files[dep] = content;
      loadStats.fromDisk++;
      logger.debug({ fileType, dependency: dep }, 'Loaded from disk');
    } catch (error) {
      loadStats.missing++;
      logger.warn({
        fileType,
        dependency: dep,
        filename,
        error: error.message
      }, 'Could not load context file');
    }
  }

  // Extract story state from available files
  if (Object.keys(context.files).length > 0) {
    context.storyState = extractStoryState(context.files);
    
    logger.info({
      fileType,
      dependencies: dependencies.length,
      loaded: Object.keys(context.files).length,
      stats: loadStats,
      storyState: {
        characters: context.storyState.characters.length,
        plotPoints: context.storyState.plotPoints.length,
        conflicts: context.storyState.conflicts.length,
        worldRules: context.storyState.worldRules.length,
        timeline: context.storyState.timeline.length
      }
    }, 'Context loaded');
  } else {
    logger.debug({ fileType }, 'No context files available');
  }

  return context;
}

/**
 * Normalize character name (trim, case-sensitive)
 * @param {string} name - Character name
 * @returns {string} - Normalized name
 */
function normalizeCharacterName(name) {
  if (!name || typeof name !== 'string') return null;
  return name.trim();
}

/**
 * Extract key story facts for continuity
 * This creates a lightweight "story state" that can be passed to maintain consistency
 * @param {Object} files - Object with fileType as key and content as value
 * @returns {Object} - Story state with normalized data
 */
function extractStoryState(files) {
  const state = {
    characters: [],
    plotPoints: [],
    worldRules: [],
    conflicts: [],
    timeline: []
  };

  const characterSet = new Set(); // For deduplication

  // Extract from characters.md
  if (files.characters) {
    const charMatch = files.characters.match(/## (?:Protagonist|Antagonist|Supporting Characters?)[\s\S]*?### Name\s*\n([^\n]+)/gi);
    if (charMatch) {
      charMatch.forEach(match => {
        const nameMatch = match.match(/### Name\s*\n([^\n]+)/i);
        if (nameMatch) {
          const normalizedName = normalizeCharacterName(nameMatch[1]);
          if (normalizedName && !characterSet.has(normalizedName)) {
            characterSet.add(normalizedName);
            state.characters.push(normalizedName);
          }
        }
      });
    }
  }

  // Extract from idea.md
  if (files.idea) {
    const loglineMatch = files.idea.match(/## Logline\s*\n([^\n]+)/i);
    if (loglineMatch) {
      state.plotPoints.push(loglineMatch[1].trim());
    }
    
    const conflictMatch = files.idea.match(/## Core Conflict[\s\S]*?\n\n([^\n]+(?:\n[^\n]+)*?)(?=\n##|$)/i);
    if (conflictMatch) {
      state.conflicts.push(conflictMatch[1].trim());
    }
  }

  // Extract from beats.md
  if (files.beats) {
    // Extract act breaks for timeline
    const actMatches = files.beats.match(/## Act ([I\d]+)/gi);
    if (actMatches) {
      actMatches.forEach(match => {
        const actMatch = match.match(/## Act ([I\d]+)/i);
        if (actMatch) {
          state.timeline.push(`Act ${actMatch[1]}`);
        }
      });
    }

    // Extract plot points
    const beatMatches = files.beats.match(/## Act [I\d]+[\s\S]*?(- [^\n]+)/gi);
    if (beatMatches) {
      beatMatches.forEach(match => {
        const beatMatch = match.match(/- ([^\n]+)/);
        if (beatMatch) {
          const plotPoint = beatMatch[1].trim();
          if (plotPoint && !state.plotPoints.includes(plotPoint)) {
            state.plotPoints.push(plotPoint);
          }
        }
      });
    }
  }

  // Extract from world.md
  if (files.world) {
    const rulesMatch = files.world.match(/## (?:Physical Rules|Social Rules)[\s\S]*?\n\n([^\n]+(?:\n[^\n]+)*?)(?=\n##|$)/gi);
    if (rulesMatch) {
      rulesMatch.forEach(match => {
        const rule = match.substring(0, 200).trim(); // Limit length
        if (rule && !state.worldRules.includes(rule)) {
          state.worldRules.push(rule);
        }
      });
    }
  }

  // Extract from scenes.md for timeline
  if (files.scenes) {
    const sceneMatches = files.scenes.match(/## Scene (\d+)[\s\S]*?/g);
    if (sceneMatches) {
      sceneMatches.forEach(match => {
        const sceneMatch = match.match(/## Scene (\d+)/);
        if (sceneMatch) {
          state.timeline.push(`Scene ${sceneMatch[1]}`);
        }
      });
    }
  }

  return state;
}

/**
 * Extract relevant section from content by parsing headings
 * @param {string} content - Full content
 * @param {string} fileType - Type of file (for section selection)
 * @param {number} maxChars - Maximum characters to extract
 * @returns {string} - Extracted relevant section
 */
function extractRelevantSection(content, fileType, maxChars = MAX_CONTEXT_CHARS) {
  if (!content || content.length === 0) return '';
  if (content.length <= maxChars) return content;

  // Parse headings and sections
  const sections = [];
  const headingRegex = /^(#{1,3})\s+(.+)$/gm;
  let lastIndex = 0;
  let match;

  while ((match = headingRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      sections.push({
        level: match[1].length,
        title: match[2].trim(),
        start: lastIndex,
        end: match.index
      });
    }
    lastIndex = match.index + match[0].length;
  }

  // Add final section
  if (lastIndex < content.length) {
    sections.push({
      level: 1,
      title: 'End',
      start: lastIndex,
      end: content.length
    });
  }

  // Select relevant sections based on file type
  const relevantSections = selectRelevantSections(sections, fileType, content, maxChars);

  // Extract and combine selected sections
  let extracted = '';
  for (const section of relevantSections) {
    const sectionContent = content.substring(section.start, section.end);
    if (extracted.length + sectionContent.length <= maxChars) {
      extracted += sectionContent + '\n\n';
    } else {
      // Truncate last section if needed
      const remaining = maxChars - extracted.length;
      if (remaining > 100) {
        extracted += sectionContent.substring(0, remaining) + '...';
      }
      break;
    }
  }

  return extracted || content.substring(0, maxChars) + '...';
}

/**
 * Select relevant sections based on file type
 * @param {Array} sections - Array of section objects
 * @param {string} fileType - Type of file being generated
 * @param {string} content - Full content
 * @param {number} maxChars - Maximum characters
 * @returns {Array} - Selected sections
 */
function selectRelevantSections(sections, fileType, content, maxChars) {
  const prioritySections = {
    'characters': ['Protagonist', 'Antagonist', 'Supporting', 'Name', 'Character'],
    'beats': ['Act I', 'Act II', 'Act III', 'Beat', 'Plot'],
    'scenes': ['Scene', 'Act', 'Sequence'],
    'world': ['Physical Rules', 'Social Rules', 'Setting', 'World']
  };

  const priorities = prioritySections[fileType] || [];
  
  // Score sections based on relevance
  const scoredSections = sections.map(section => {
    let score = 0;
    const titleLower = section.title.toLowerCase();
    
    for (const priority of priorities) {
      if (titleLower.includes(priority.toLowerCase())) {
        score += 10;
      }
    }
    
    // Prefer higher level headings (## over ###)
    score += (4 - section.level);
    
    return { ...section, score };
  });

  // Sort by score and take top sections that fit
  scoredSections.sort((a, b) => b.score - a.score);
  
  const selected = [];
  let totalChars = 0;
  
  for (const section of scoredSections) {
    const sectionLength = section.end - section.start;
    if (totalChars + sectionLength <= maxChars) {
      selected.push(section);
      totalChars += sectionLength;
    } else if (selected.length === 0) {
      // At least include the top section even if it's too long
      selected.push(section);
      break;
    }
  }

  // Sort selected sections back to original order
  selected.sort((a, b) => a.start - b.start);
  
  return selected;
}

/**
 * Check if context has at least one conflict thread
 * @param {Object} context - Context object
 * @returns {boolean} - True if conflicts exist
 */
function hasConflictThread(context) {
  if (!context.storyState) return false;
  return context.storyState.conflicts.length > 0;
}

/**
 * Check for character name consistency
 * @param {Object} context - Context object
 * @param {string} content - Content to check
 * @returns {Array<string>} - Array of unknown character names found
 */
function checkCharacterConsistency(context, content) {
  if (!context.storyState || context.storyState.characters.length === 0) {
    return [];
  }

  const unknownNames = [];
  const knownNames = new Set(context.storyState.characters.map(n => n.toLowerCase()));
  
  // Extract potential character names (capitalized words that appear multiple times)
  const wordRegex = /\b([A-Z][a-z]+)\b/g;
  const wordCounts = new Map();
  let match;
  
  while ((match = wordRegex.exec(content)) !== null) {
    const word = match[1];
    if (word.length > 2) { // Ignore short words
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }
  }
  
  // Check if any capitalized words that appear multiple times are unknown characters
  for (const [word, count] of wordCounts.entries()) {
    if (count >= 2 && !knownNames.has(word.toLowerCase())) {
      // Check if it's likely a character name (not a common word)
      const commonWords = new Set(['the', 'and', 'but', 'for', 'with', 'from', 'that', 'this']);
      if (!commonWords.has(word.toLowerCase())) {
        unknownNames.push(word);
      }
    }
  }
  
  return unknownNames;
}

/**
 * Check plot alignment between beats and scenes
 * @param {Object} context - Context object
 * @returns {Array<string>} - Array of alignment issues
 */
function checkPlotAlignment(context) {
  if (!context.storyState || !context.files) {
    return [];
  }

  const issues = [];
  
  // Check if scenes reference beats that aren't in plotPoints
  if (context.files.scenes && context.files.beats) {
    const sceneBeatRefs = context.files.scenes.match(/Act [I\d]+/gi) || [];
    const knownActs = new Set(context.storyState.timeline.filter(t => t.startsWith('Act')));
    
    for (const ref of sceneBeatRefs) {
      if (!knownActs.has(ref)) {
        issues.push(`Scene references ${ref} which is not in story beats`);
      }
    }
  }
  
  return issues;
}

/**
 * Build context prompt for AI generation
 * This formats the context in a way that helps the LLM maintain continuity
 * @param {string} fileType - Type of file being generated
 * @param {Object} context - Story context from previous files
 * @param {string} originalInput - Original user input
 * @returns {string} - Formatted context prompt
 */
export function buildContextPrompt(fileType, context, originalInput) {
  validateFileType(fileType);

  if (!context || Object.keys(context.files).length === 0) {
    return originalInput;
  }

  let contextPrompt = `\n\n=== STORY CONTEXT FOR CONTINUITY ===\n\n`;
  contextPrompt += `IMPORTANT: You must maintain consistency with the following previously established story elements:\n\n`;

  // Add story state summary
  if (context.storyState) {
    if (context.storyState.characters.length > 0) {
      contextPrompt += `**ESTABLISHED CHARACTERS:** ${context.storyState.characters.join(', ')}\n`;
      contextPrompt += `→ Use these EXACT character names. Do not create new names or variations.\n\n`;
    }

    if (context.storyState.plotPoints.length > 0) {
      contextPrompt += `**KEY PLOT POINTS:**\n`;
      context.storyState.plotPoints.slice(0, 5).forEach((point, i) => {
        contextPrompt += `  ${i + 1}. ${point}\n`;
      });
      contextPrompt += `→ Ensure your content aligns with these established plot points.\n\n`;
    }

    // Ensure conflict thread is present
    if (context.storyState.conflicts.length > 0) {
      contextPrompt += `**CORE CONFLICTS:** ${context.storyState.conflicts.join('; ')}\n`;
      contextPrompt += `→ Maintain consistency with these conflict threads.\n\n`;
    } else {
      // Inject placeholder conflict note if missing
      contextPrompt += `**CONFLICT NOTE:** No explicit conflict thread found in previous files. `;
      contextPrompt += `Ensure your content includes meaningful conflict or tension.\n\n`;
      logger.warn({ fileType }, 'No conflict thread found in context');
    }

    if (context.storyState.timeline.length > 0) {
      contextPrompt += `**STORY TIMELINE:** ${context.storyState.timeline.slice(0, 5).join(' → ')}\n`;
      contextPrompt += `→ Maintain chronological consistency with this structure.\n\n`;
    }
  }

  // Add relevant file contents (condensed for token efficiency)
  if (fileType === 'dialogue' || fileType === 'screenplay') {
    // For dialogue/screenplay, include full character and scene context
    if (context.files.characters) {
      contextPrompt += `\n--- CHARACTER PROFILES (for voice consistency) ---\n`;
      contextPrompt += extractRelevantSection(context.files.characters, 'characters');
      contextPrompt += `\n`;
    }

    if (context.files.scenes) {
      contextPrompt += `\n--- SCENE STRUCTURE (for dialogue context) ---\n`;
      contextPrompt += extractRelevantSection(context.files.scenes, 'scenes');
      contextPrompt += `\n`;
    }
  } else if (fileType === 'scenes') {
    // For scenes, include beats and character context
    if (context.files.beats) {
      contextPrompt += `\n--- STORY BEATS (scene structure must align) ---\n`;
      contextPrompt += extractRelevantSection(context.files.beats, 'beats');
      contextPrompt += `\n`;
    }
  }

  // Consistency checks
  const unknownCharacters = checkCharacterConsistency(context, originalInput);
  if (unknownCharacters.length > 0) {
    logger.warn({
      fileType,
      unknownCharacters
    }, 'Unknown character names detected');
    contextPrompt += `\n**CHARACTER WARNING:** The following names appear but are not in established characters: ${unknownCharacters.join(', ')}\n`;
    contextPrompt += `→ Use only established character names or explain new characters.\n\n`;
  }

  const plotIssues = checkPlotAlignment(context);
  if (plotIssues.length > 0) {
    logger.warn({
      fileType,
      issues: plotIssues
    }, 'Plot alignment issues detected');
    contextPrompt += `\n**PLOT ALIGNMENT WARNING:** ${plotIssues.join('; ')}\n`;
    contextPrompt += `→ Ensure scenes align with established story beats.\n\n`;
  }

  contextPrompt += `\n=== END CONTEXT ===\n\n`;
  contextPrompt += `ORIGINAL STORY INPUT:\n${originalInput}\n\n`;
  contextPrompt += `Remember: Maintain character names, plot consistency, and established world rules from the context above.`;

  // Debug output
  if (DEBUG_CONTEXT) {
    logger.debug({
      fileType,
      promptLength: contextPrompt.length,
      prompt: contextPrompt
    }, 'Full context prompt');
  }

  return contextPrompt;
}

// Re-export from storyConfig for backward compatibility
export { getFileOrder, getDependencies } from './storyConfig.js';

// Export functions for testing
export { extractStoryState, extractRelevantSection };

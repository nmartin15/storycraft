/**
 * Chunking Service for Long Content
 * 
 * Breaks down long screenplays and dialogue into scene-by-scene generation
 * to maintain context and prevent LLM degradation
 */

/**
 * Extract scenes from a scenes.md file
 * @param {string} scenesContent - Content of scenes.md
 * @returns {Array} - Array of scene objects with title and content
 */
export function extractScenes(scenesContent) {
  if (!scenesContent) return [];
  
  const scenes = [];
  const sceneRegex = /## Scene ([\d\w\s]+)\n([\s\S]*?)(?=\n## Scene |$)/g;
  let match;
  
  while ((match = sceneRegex.exec(scenesContent)) !== null) {
    scenes.push({
      number: scenes.length + 1,
      title: match[1].trim(),
      content: match[2].trim(),
      fullContent: match[0].trim()
    });
  }
  
  // If no structured scenes found, try to split by headers
  if (scenes.length === 0) {
    const headerRegex = /##\s+([^\n]+)/g;
    let headerMatch;
    const sections = [];
    let lastIndex = 0;
    
    while ((headerMatch = headerRegex.exec(scenesContent)) !== null) {
      if (sections.length > 0) {
        sections[sections.length - 1].content = scenesContent.substring(
          sections[sections.length - 1].startIndex,
          headerMatch.index
        ).trim();
      }
      
      sections.push({
        number: sections.length + 1,
        title: headerMatch[1].trim(),
        startIndex: headerMatch.index,
        content: ''
      });
      lastIndex = headerMatch.index;
    }
    
    if (sections.length > 0) {
      sections[sections.length - 1].content = scenesContent.substring(lastIndex).trim();
      return sections;
    }
  }
  
  return scenes;
}

/**
 * Check if content is long enough to require chunking
 * @param {string} content - Content to check
 * @param {number} threshold - Character threshold (default: 5000)
 * @returns {boolean}
 */
export function shouldChunk(content, threshold = 5000) {
  return content && content.length > threshold;
}

/**
 * Generate screenplay scene-by-scene with context
 * @param {string} fileType - 'screenplay' or 'dialogue'
 * @param {string} input - Original input
 * @param {Object} context - Story context
 * @param {Array} scenes - Array of scene objects from scenes.md
 * @param {string} clientId - Optional client ID for progress tracking
 * @param {Function} generateSceneFn - Function to generate a single scene
 * @param {Object} options - Options for chunk processing (retries, parallel, etc.)
 * @returns {Promise<string>} - Complete generated content
 */
export async function generateChunkedContent(
  fileType,
  input,
  context,
  scenes,
  clientId = null,
  generateSceneFn,
  options = {}
) {
  if (!scenes || scenes.length === 0) {
    // No scenes to chunk, generate normally
    return await generateSceneFn(fileType, input, context, null);
  }
  
  const { progressTracker } = await import('./progressTracker.js');
  const { performanceMonitor } = await import('./performanceMonitor.js');
  const { withRetry } = await import('./retry.js');
  
  const chunkStartTime = Date.now();
  const maxRetries = options.maxRetries || 2;
  const retryDelay = options.retryDelay || 1000;
  const parallelLimit = options.parallelLimit || 1; // Default to sequential for context preservation
  
  const generatedScenes = [];
  const sceneContext = {
    ...context,
    previousScenes: []
  };
  
  // Process scenes with optional parallelization
  if (parallelLimit > 1 && options.allowParallel) {
    // Parallel processing (use with caution - may lose context)
    const scenePromises = scenes.map(async (scene, i) => {
      const sceneNumber = i + 1;
      const totalScenes = scenes.length;
      
      if (clientId) {
        const sceneTitle = scene.title || `Scene ${sceneNumber}`;
        progressTracker.sendSceneProgress(
          clientId,
          fileType,
          sceneNumber,
          totalScenes,
          `Generating ${fileType} scene ${sceneNumber}/${totalScenes}: ${sceneTitle}`
        );
      }
      
      const sceneSpecificContext = {
        ...sceneContext,
        currentScene: scene,
        sceneNumber: sceneNumber,
        totalScenes: totalScenes
      };
      
      return withRetry(
        async () => {
          const generatedScene = await generateSceneFn(
            fileType,
            input,
            sceneSpecificContext,
            scene
          );
          return { index: i, scene, generated: generatedScene };
        },
        {
          context: `Scene ${sceneNumber} generation`,
          maxRetries,
          baseDelay: retryDelay
        }
      ).catch(error => {
        console.error(`Error generating ${fileType} scene ${sceneNumber} after retries:`, error);
        if (clientId) {
          progressTracker.sendError(clientId, `Failed to generate scene ${sceneNumber}: ${error.message}`);
        }
        return { index: i, scene, generated: `\n\n# Error generating scene ${sceneNumber}\n${error.message}\n\n` };
      });
    });
    
    const results = await Promise.all(scenePromises);
    results.sort((a, b) => a.index - b.index);
    generatedScenes.push(...results.map(r => ({ ...r.scene, generated: r.generated })));
  } else {
    // Sequential processing (default - preserves context)
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneNumber = i + 1;
      const totalScenes = scenes.length;
      
      // Send progress update for this scene
      if (clientId) {
        const sceneTitle = scene.title || `Scene ${sceneNumber}`;
        progressTracker.sendSceneProgress(
          clientId,
          fileType,
          sceneNumber,
          totalScenes,
          `Generating ${fileType} scene ${sceneNumber}/${totalScenes}: ${sceneTitle}`
        );
      }
      
      // Build context for this scene
      const sceneSpecificContext = {
        ...sceneContext,
        currentScene: scene,
        sceneNumber: sceneNumber,
        totalScenes: totalScenes,
        previousScene: i > 0 ? generatedScenes[i - 1] : null,
        previousScenes: generatedScenes.slice(0, i) // All previous generated scenes
      };
      
      console.log(`Generating ${fileType} scene ${sceneNumber}/${totalScenes}: ${scene.title || `Scene ${sceneNumber}`}`);
      
      try {
        // Generate this scene with retry logic
        const generatedScene = await withRetry(
          () => generateSceneFn(fileType, input, sceneSpecificContext, scene),
          {
            context: `Scene ${sceneNumber} generation`,
            maxRetries,
            baseDelay: retryDelay
          }
        );
        
        generatedScenes.push({
          ...scene,
          generated: generatedScene
        });
        
        // Update context for next scene
        sceneContext.previousScenes.push(generatedScene);
      } catch (error) {
        console.error(`Error generating ${fileType} scene ${sceneNumber} after retries:`, error);
        if (clientId) {
          progressTracker.sendError(clientId, `Failed to generate scene ${sceneNumber}: ${error.message}`);
        }
        // Continue with next scene even if one fails
        generatedScenes.push({
          ...scene,
          generated: `\n\n# Error generating scene ${sceneNumber}\n${error.message}\n\n`
        });
      }
    }
  }
  
  // Record chunking performance
  const chunkDuration = Date.now() - chunkStartTime;
  performanceMonitor.recordChunking(scenes.length, chunkDuration);
  
  // Combine all scenes into final document
  return combineScenes(fileType, generatedScenes);
}

/**
 * Combine generated scenes into a complete document
 * @param {string} fileType - 'screenplay' or 'dialogue'
 * @param {Array} generatedScenes - Array of generated scene objects
 * @returns {string} - Combined content
 */
function combineScenes(fileType, generatedScenes) {
  const header = fileType === 'screenplay' 
    ? '# Screenplay Draft\n\n'
    : '# Dialogue Drafts\n\n';
  
  let combined = header;
  
  for (const scene of generatedScenes) {
    combined += `## Scene ${scene.number}${scene.title ? ': ' + scene.title : ''}\n\n`;
    combined += scene.generated + '\n\n';
  }
  
  return combined;
}

/**
 * Build scene-specific prompt with context
 * @param {string} fileType - 'screenplay' or 'dialogue'
 * @param {Object} sceneContext - Context for this specific scene
 * @param {Object} scene - Current scene object
 * @returns {string} - Scene-specific context prompt
 */
export function buildSceneContextPrompt(fileType, sceneContext, scene) {
  let prompt = `\n\n=== SCENE ${sceneContext.sceneNumber}/${sceneContext.totalScenes} CONTEXT ===\n\n`;
  
  prompt += `You are generating ${fileType} content for Scene ${sceneContext.sceneNumber}: "${scene.title}"\n\n`;
  
  // Previous scene summary
  if (sceneContext.previousScene) {
    prompt += `**PREVIOUS SCENE SUMMARY:**\n`;
    prompt += `Scene ${sceneContext.sceneNumber - 1}: ${sceneContext.previousScene.title}\n`;
    prompt += `Key events: [Extract key plot points from previous scene]\n`;
    prompt += `Ending state: [How did the previous scene end?]\n\n`;
  }
  
  // Current scene details
  if (scene.content) {
    prompt += `**CURRENT SCENE DETAILS:**\n`;
    prompt += `${scene.content.substring(0, 500)}${scene.content.length > 500 ? '...' : ''}\n\n`;
  }
  
  // Character context
  if (sceneContext.files?.characters) {
    prompt += `**CHARACTERS IN THIS SCENE:**\n`;
    // Extract characters mentioned in scene
    const characterNames = extractCharacterNames(sceneContext.files.characters);
    if (characterNames.length > 0) {
      prompt += `Ensure these characters maintain their established voices: ${characterNames.join(', ')}\n\n`;
    }
  }
  
  // Story continuity
  prompt += `**CONTINUITY REQUIREMENTS:**\n`;
  prompt += `- This scene must flow naturally from the previous scene\n`;
  prompt += `- Maintain character consistency and established plot points\n`;
  prompt += `- Advance the story toward the next scene\n`;
  prompt += `- Keep dialogue and action aligned with the scene structure\n\n`;
  
  prompt += `=== END SCENE CONTEXT ===\n\n`;
  
  return prompt;
}

/**
 * Extract character names from characters.md
 * @param {string} charactersContent - Content of characters.md
 * @returns {Array} - Array of character names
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


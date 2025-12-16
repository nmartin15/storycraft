/**
 * Validation Service for Cross-File Consistency
 * 
 * Checks generated files for consistency issues:
 * - Character name consistency
 * - Plot point alignment
 * - Scene structure consistency
 * - Dialogue-character matching
 */

/**
 * Validate all story files for consistency
 * @param {Object} files - Object with fileType as key and content as value
 * @returns {Object} - Validation results with issues and warnings
 */
export function validateStoryConsistency(files) {
  const results = {
    valid: true,
    issues: [],
    warnings: [],
    characterNames: {},
    plotPoints: [],
    sceneCount: 0
  };
  
  // Extract character names from characters.md
  if (files.characters) {
    results.characterNames = extractAllCharacterNames(files.characters);
  }
  
  // Extract plot points from beats.md
  if (files.beats) {
    results.plotPoints = extractPlotPoints(files.beats);
  }
  
  // Count scenes
  if (files.scenes) {
    results.sceneCount = countScenes(files.scenes);
  }
  
  // Validate character name consistency
  if (Object.keys(results.characterNames).length > 0) {
    validateCharacterNames(files, results);
  }
  
  // Validate scene structure
  if (files.scenes && files.beats) {
    validateSceneStructure(files, results);
  }
  
  // Validate dialogue-character matching
  if (files.dialogue && files.characters) {
    validateDialogueCharacters(files, results);
  }
  
  // Validate screenplay-scene alignment
  if (files.screenplay && files.scenes) {
    validateScreenplayScenes(files, results);
  }
  
  // Determine overall validity
  results.valid = results.issues.length === 0;
  
  return results;
}

/**
 * Extract all character names from characters.md
 * @param {string} charactersContent - Content of characters.md
 * @returns {Object} - Object with character type as key and name as value
 */
function extractAllCharacterNames(charactersContent) {
  const names = {};
  const sections = charactersContent.split(/## (Protagonist|Antagonist|Supporting Characters?)/i);
  
  for (let i = 1; i < sections.length; i += 2) {
    const type = sections[i].toLowerCase();
    const content = sections[i + 1] || '';
    const nameMatch = content.match(/### Name\s*\n([^\n]+)/i);
    
    if (nameMatch) {
      const name = nameMatch[1].trim();
      if (name && !name.startsWith('[') && name.length > 0) {
        names[type] = name;
      }
    }
  }
  
  return names;
}

/**
 * Extract plot points from beats.md
 * @param {string} beatsContent - Content of beats.md
 * @returns {Array} - Array of plot point strings
 */
function extractPlotPoints(beatsContent) {
  const points = [];
  const beatRegex = /- (Opening Image|Catalyst|Inciting Incident|Rising Conflict|Midpoint Reversal|Dark Night of the Soul|Climax|Fallout|Final Image):\s*\n([^\n]+(?:\n[^\n]+)*?)(?=\n- |$)/gi;
  let match;
  
  while ((match = beatRegex.exec(beatsContent)) !== null) {
    points.push({
      type: match[1],
      content: match[2].trim()
    });
  }
  
  return points;
}

/**
 * Count scenes in scenes.md
 * @param {string} scenesContent - Content of scenes.md
 * @returns {number} - Number of scenes
 */
function countScenes(scenesContent) {
  const sceneRegex = /## Scene /gi;
  const matches = scenesContent.match(sceneRegex);
  return matches ? matches.length : 0;
}

/**
 * Validate character name consistency across all files
 * @param {Object} files - All story files
 * @param {Object} results - Validation results object to update
 */
function validateCharacterNames(files, results) {
  const expectedNames = Object.values(results.characterNames).filter(Boolean);
  
  if (expectedNames.length === 0) return;
  
  // Check each file for character name usage
  const fileTypes = ['scenes', 'onesheet', 'dialogue', 'screenplay', 'beats'];
  
  for (const fileType of fileTypes) {
    if (!files[fileType]) continue;
    
    const content = files[fileType];
    const foundNames = findCharacterNamesInContent(content, expectedNames);
    const missingNames = expectedNames.filter(name => !foundNames.includes(name));
    const unexpectedNames = findUnexpectedNames(content, expectedNames);
    
    // Check for name variations
    for (const expectedName of expectedNames) {
      const variations = findNameVariations(content, expectedName);
      if (variations.length > 0) {
        results.warnings.push({
          file: fileType,
          type: 'character_name_variation',
          message: `Character "${expectedName}" appears with variations: ${variations.join(', ')}`,
          severity: 'warning'
        });
      }
    }
    
    // Report unexpected names
    if (unexpectedNames.length > 0) {
      results.issues.push({
        file: fileType,
        type: 'unexpected_character',
        message: `Found unexpected character names: ${unexpectedNames.join(', ')}. Expected: ${expectedNames.join(', ')}`,
        severity: 'error'
      });
    }
  }
}

/**
 * Find character names in content
 * @param {string} content - Content to search
 * @param {Array} expectedNames - Array of expected character names
 * @returns {Array} - Array of found names
 */
function findCharacterNamesInContent(content, expectedNames) {
  const found = [];
  for (const name of expectedNames) {
    // Look for name as standalone word or in dialogue format
    const regex = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(content)) {
      found.push(name);
    }
  }
  return found;
}

/**
 * Find unexpected character names
 * @param {string} content - Content to search
 * @param {Array} expectedNames - Array of expected character names
 * @returns {Array} - Array of unexpected names
 */
function findUnexpectedNames(content, expectedNames) {
  // This is a simplified check - in production, you might want more sophisticated name detection
  const namePattern = /(?:^|\n)([A-Z][a-z]+ [A-Z][a-z]+|[A-Z][a-z]+):/gm;
  const found = [];
  let match;
  
  while ((match = namePattern.exec(content)) !== null) {
    const name = match[1].trim();
    if (name && !expectedNames.some(expected => 
      expected.toLowerCase() === name.toLowerCase() ||
      name.toLowerCase().includes(expected.toLowerCase()) ||
      expected.toLowerCase().includes(name.toLowerCase())
    )) {
      // Check if it's a common word (skip)
      const commonWords = ['Scene', 'INT', 'EXT', 'FADE', 'CUT', 'The', 'A', 'An'];
      if (!commonWords.some(word => name === word)) {
        found.push(name);
      }
    }
  }
  
  return [...new Set(found)]; // Remove duplicates
}

/**
 * Find name variations
 * @param {string} content - Content to search
 * @param {string} expectedName - Expected character name
 * @returns {Array} - Array of variations found
 */
function findNameVariations(content, expectedName) {
  const variations = [];
  const parts = expectedName.split(' ');
  
  // Look for first name only
  if (parts.length > 1) {
    const firstName = parts[0];
    const regex = new RegExp(`\\b${firstName}\\b`, 'i');
    if (regex.test(content) && !content.includes(expectedName)) {
      variations.push(firstName);
    }
  }
  
  // Look for last name only
  if (parts.length > 1) {
    const lastName = parts[parts.length - 1];
    const regex = new RegExp(`\\b${lastName}\\b`, 'i');
    if (regex.test(content) && !content.includes(expectedName)) {
      variations.push(lastName);
    }
  }
  
  return variations;
}

/**
 * Validate scene structure consistency
 * @param {Object} files - All story files
 * @param {Object} results - Validation results object to update
 */
function validateSceneStructure(files, results) {
  const scenesCount = results.sceneCount;
  const beatsCount = results.plotPoints.length;
  
  // Check if scene count aligns with beats structure
  if (scenesCount === 0) {
    results.warnings.push({
      file: 'scenes',
      type: 'no_scenes',
      message: 'No scenes found in scenes.md',
      severity: 'warning'
    });
  }
  
  // Check if beats have corresponding scenes
  if (beatsCount > 0 && scenesCount === 0) {
    results.issues.push({
      file: 'scenes',
      type: 'missing_scenes',
      message: `Beats.md defines ${beatsCount} plot points but no scenes found`,
      severity: 'error'
    });
  }
}

/**
 * Validate dialogue matches character profiles
 * @param {Object} files - All story files
 * @param {Object} results - Validation results object to update
 */
function validateDialogueCharacters(files, results) {
  const expectedNames = Object.values(results.characterNames).filter(Boolean);
  
  if (expectedNames.length === 0) return;
  
  // Extract character names from dialogue
  const dialogueContent = files.dialogue;
  const dialogueNames = extractDialogueCharacters(dialogueContent);
  
  // Check if dialogue uses characters that don't exist
  for (const dialogueName of dialogueNames) {
    const isExpected = expectedNames.some(expected => 
      expected.toLowerCase() === dialogueName.toLowerCase() ||
      dialogueName.toLowerCase().includes(expected.toLowerCase())
    );
    
    if (!isExpected) {
      results.warnings.push({
        file: 'dialogue',
        type: 'unknown_character_dialogue',
        message: `Dialogue includes character "${dialogueName}" not found in character profiles`,
        severity: 'warning'
      });
    }
  }
}

/**
 * Extract character names from dialogue
 * @param {string} dialogueContent - Content of dialogue.md
 * @returns {Array} - Array of character names
 */
function extractDialogueCharacters(dialogueContent) {
  const names = [];
  const dialoguePattern = /- ([A-Z][a-z]+(?: [A-Z][a-z]+)?):/g;
  let match;
  
  while ((match = dialoguePattern.exec(dialogueContent)) !== null) {
    const name = match[1].trim();
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  
  return names;
}

/**
 * Validate screenplay scenes align with scene structure
 * @param {Object} files - All story files
 * @param {Object} results - Validation results object to update
 */
function validateScreenplayScenes(files, results) {
  const screenplayScenes = countScenes(files.screenplay);
  const expectedScenes = results.sceneCount;
  
  if (expectedScenes > 0 && screenplayScenes !== expectedScenes) {
    results.warnings.push({
      file: 'screenplay',
      type: 'scene_count_mismatch',
      message: `Screenplay has ${screenplayScenes} scenes but scenes.md defines ${expectedScenes} scenes`,
      severity: 'warning'
    });
  }
}

/**
 * Format validation results for display
 * @param {Object} results - Validation results
 * @returns {Object} - Formatted results
 */
export function formatValidationResults(results) {
  return {
    valid: results.valid,
    summary: {
      totalIssues: results.issues.length,
      totalWarnings: results.warnings.length,
      characterCount: Object.keys(results.characterNames).length,
      sceneCount: results.sceneCount,
      plotPointCount: results.plotPoints.length
    },
    issues: results.issues.map(issue => ({
      file: issue.file,
      type: issue.type,
      message: issue.message,
      severity: issue.severity
    })),
    warnings: results.warnings.map(warning => ({
      file: warning.file,
      type: warning.type,
      message: warning.message,
      severity: warning.severity
    }))
  };
}


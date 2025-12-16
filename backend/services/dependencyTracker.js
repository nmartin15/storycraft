/**
 * Dependency Tracker
 * Tracks which files depend on which other files
 * Used to warn users when regenerating a file might affect other files
 */

import { FILE_DEPENDENCIES } from './storyConfig.js';

/**
 * Get files that depend on a given file type
 * @param {string} fileType - The file type being regenerated
 * @returns {Array<string>} - Array of file types that depend on this one
 */
export function getDependentFiles(fileType) {
  const dependents = [];
  
  // Check each file type to see if it depends on the given fileType
  for (const [dependentFile, dependencies] of Object.entries(FILE_DEPENDENCIES)) {
    if (dependencies.includes(fileType)) {
      dependents.push(dependentFile);
    }
  }
  
  return dependents;
}

/**
 * Get all files that would be affected by regenerating a file
 * This includes direct dependents and their dependents (transitive)
 * @param {string} fileType - The file type being regenerated
 * @returns {Array<string>} - Array of all affected file types
 */
export function getAllAffectedFiles(fileType) {
  const affected = new Set();
  const queue = [fileType];
  
  while (queue.length > 0) {
    const current = queue.shift();
    const dependents = getDependentFiles(current);
    
    for (const dependent of dependents) {
      if (!affected.has(dependent)) {
        affected.add(dependent);
        queue.push(dependent); // Check if this dependent has its own dependents
      }
    }
  }
  
  return Array.from(affected);
}

/**
 * Get a human-readable warning message for regenerating a file
 * @param {string} fileType - The file type being regenerated
 * @returns {Object} - Warning info with message and affected files
 */
export function getRegenerationWarning(fileType) {
  const affected = getAllAffectedFiles(fileType);
  
  if (affected.length === 0) {
    return {
      hasWarning: false,
      message: null,
      affectedFiles: []
    };
  }
  
  const fileLabels = {
    'idea': 'Idea',
    'characters': 'Characters',
    'world': 'World & Setting',
    'beats': 'Story Beats',
    'scenes': 'Scenes',
    'dialogue': 'Dialogue',
    'screenplay': 'Screenplay'
  };
  
  const affectedLabels = affected.map(ft => fileLabels[ft] || ft);
  
  let message = `⚠️ Regenerating ${fileLabels[fileType] || fileType} may affect:\n\n`;
  message += affectedLabels.map(label => `  • ${label}`).join('\n');
  message += `\n\nThese files reference content from ${fileLabels[fileType] || fileType} and may need to be regenerated to stay consistent.`;
  
  return {
    hasWarning: true,
    message,
    affectedFiles: affected
  };
}


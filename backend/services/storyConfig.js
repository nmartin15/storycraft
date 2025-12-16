/**
 * Story Configuration
 * Centralizes file order, dependencies, and context limits
 */

/**
 * File generation order - earlier files provide context for later ones
 */
export const FILE_ORDER = [
  'idea',
  'characters',
  'world',
  'beats',
  'scenes',
  'onesheet',
  'dialogue',
  'screenplay'
];

/**
 * Valid file types
 */
export const VALID_FILE_TYPES = new Set(FILE_ORDER);

/**
 * Dependencies: which files should be included as context for each file type
 */
export const FILE_DEPENDENCIES = {
  'idea': [], // No dependencies - foundation file
  'characters': ['idea'], // Needs idea for character context
  'world': ['idea'], // Needs idea for world context
  'beats': ['idea', 'characters', 'world'], // Needs foundation
  'scenes': ['idea', 'characters', 'world', 'beats'], // Needs structure
  'onesheet': ['idea', 'characters', 'world', 'beats', 'scenes'], // Needs full story structure for synopsis
  'dialogue': ['idea', 'characters', 'scenes'], // Needs characters and scene context
  'screenplay': ['idea', 'characters', 'world', 'beats', 'scenes'] // Needs everything
};

/**
 * Maximum characters for context extraction (configurable via env)
 */
export const MAX_CONTEXT_CHARS = parseInt(
  process.env.MAX_CONTEXT_CHARS || '2000',
  10
);

/**
 * Validate file type
 * @param {string} fileType - File type to validate
 * @throws {Error} If file type is invalid
 */
export function validateFileType(fileType) {
  if (!fileType || typeof fileType !== 'string') {
    throw new Error(`Invalid fileType: must be a non-empty string, got ${typeof fileType}`);
  }

  if (!VALID_FILE_TYPES.has(fileType)) {
    throw new Error(
      `Invalid fileType: "${fileType}". Must be one of: ${Array.from(VALID_FILE_TYPES).join(', ')}`
    );
  }

  return true;
}

/**
 * Get dependencies for a file type
 * @param {string} fileType - File type
 * @returns {Array<string>} - Array of dependency file types
 */
export function getDependencies(fileType) {
  validateFileType(fileType);
  return FILE_DEPENDENCIES[fileType] || [];
}

/**
 * Get the generation order for files
 * @returns {Array<string>} - Array of file types in generation order
 */
export function getFileOrder() {
  return [...FILE_ORDER];
}


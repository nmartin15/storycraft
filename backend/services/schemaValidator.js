/**
 * Schema Validator
 * 
 * Validates that generated content contains required sections
 * Uses regex-based validation for each file type
 */

import logger from './logger.js';

// Required sections for each file type
const REQUIRED_SECTIONS = {
  'idea': [
    /## Logline/i,
    /## Theme/i,
    /## Genre/i,
    /## Core Concept/i,
    /## Core Conflict/i
  ],
  'characters': [
    /## .*Protagonist/i,
    /## .*Antagonist/i,
    /- Conflict Hooks:/i
  ],
  'world': [
    /## Time & Place/i,
    /## Social Rules/i,
    /## Physical Rules/i,
    /## Systemic Conflicts/i
  ],
  'beats': [
    /## Act [I\d]+/i,
    /- Conflict Driver:/i
  ],
  'scenes': [
    /## Scene \d+/i,
    /- Conflict\/Obstacle:/i
  ],
  'dialogue': [
    /## Scene \d+:/i,
    /- Conflict Beat:/i
  ],
  'onesheet': [
    /## OneSheet/i,
    /Central Conflict/i
  ],
  'screenplay': [
    /## Scene/i,
    /Conflict Beat:/i
  ]
};

/**
 * Validate that content contains required sections
 * @param {string} fileType - Type of file
 * @param {string} content - Generated content
 * @returns {Object} { valid: boolean, missing: string[], warnings: string[] }
 */
export function validateContent(fileType, content) {
  if (!content || typeof content !== 'string') {
    logger.warn('schemaValidator', 'Content is empty or invalid', { fileType });
    return {
      valid: false,
      missing: ['Content is empty or invalid'],
      warnings: []
    };
  }

  const requiredSections = REQUIRED_SECTIONS[fileType] || [];
  
  if (requiredSections.length === 0) {
    // No validation rules for this file type
    return { valid: true, missing: [], warnings: [] };
  }

  const missing = [];
  const warnings = [];

  // Check each required section
  for (const pattern of requiredSections) {
    if (!pattern.test(content)) {
      const sectionName = pattern.toString().replace(/[\/\^$]/g, '');
      missing.push(sectionName);
    }
  }

  // Additional validation checks
  if (content.length < 200) {
    warnings.push('Content is very short - may be incomplete');
  }

  // Check for excessive placeholders
  const placeholderCount = (content.match(/\[.*?\]/g) || []).length;
  if (placeholderCount > 5) {
    warnings.push(`Found ${placeholderCount} placeholder brackets - content may be incomplete`);
  }

  const valid = missing.length === 0;

  if (!valid) {
    logger.warn('schemaValidator', 'Content validation failed', {
      fileType,
      missing,
      contentLength: content.length
    });
  } else if (warnings.length > 0) {
    logger.info('schemaValidator', 'Content validation passed with warnings', {
      fileType,
      warnings
    });
  } else {
    logger.debug('schemaValidator', 'Content validation passed', { fileType });
  }

  return { valid, missing, warnings };
}

export default { validateContent };


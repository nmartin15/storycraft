import express from 'express';
import { validateStoryConsistency, formatValidationResults } from '../services/validationService.js';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.join(__dirname, '../../story');

const router = express.Router();

/**
 * Validate all story files for consistency
 * POST /api/validation/check
 * Body: { files: { idea: '...', characters: '...', ... } } (optional - if not provided, loads from disk)
 */
router.post('/check', async (req, res) => {
  try {
    let files = req.body.files || {};
    
    // If files not provided, load from disk
    if (Object.keys(files).length === 0) {
      const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];
      
      for (const fileType of fileTypes) {
        const filename = `${fileType}.md`;
        const filePath = path.join(STORY_DIR, filename);
        
        try {
          if (await fs.pathExists(filePath)) {
            files[fileType] = await fs.readFile(filePath, 'utf-8');
          }
        } catch (error) {
          console.warn(`Could not load ${filename}:`, error.message);
        }
      }
    }
    
    // Validate consistency
    const validationResults = validateStoryConsistency(files);
    const formattedResults = formatValidationResults(validationResults);
    
    res.json({
      success: true,
      validation: formattedResults
    });
  } catch (error) {
    console.error('Error validating story:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate story',
      message: error.message
    });
  }
});

/**
 * Get validation summary
 * GET /api/validation/summary
 */
router.get('/summary', async (req, res) => {
  try {
    const files = {};
    const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];
    
    for (const fileType of fileTypes) {
      const filename = `${fileType}.md`;
      const filePath = path.join(STORY_DIR, filename);
      
      try {
        if (await fs.pathExists(filePath)) {
          files[fileType] = await fs.readFile(filePath, 'utf-8');
        }
      } catch (error) {
        // File doesn't exist or can't be read - skip
      }
    }
    
    const validationResults = validateStoryConsistency(files);
    const formattedResults = formatValidationResults(validationResults);
    
    res.json({
      success: true,
      summary: formattedResults.summary,
      valid: formattedResults.valid
    });
  } catch (error) {
    console.error('Error getting validation summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get validation summary',
      message: error.message
    });
  }
});

export default router;


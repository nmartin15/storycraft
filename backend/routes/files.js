import express from 'express';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();
const STORY_DIR = path.join(__dirname, '../../story');

/**
 * Save a file to the story directory
 * POST /api/files/save
 * Body: { filename: 'idea.md', content: 'markdown content' }
 */
router.post('/save', async (req, res) => {
  try {
    const { filename, content } = req.body;
    
    if (!filename || !content) {
      return res.status(400).json({ 
        error: 'Missing required fields: filename and content' 
      });
    }
    
    // Validate filename (prevent directory traversal)
    const validFilenames = [
      'idea.md', 'characters.md', 'world.md', 'beats.md', 
      'scenes.md', 'onesheet.md', 'dialogue.md', 'screenplay.md'
    ];
    
    if (!validFilenames.includes(filename)) {
      return res.status(400).json({ 
        error: `Invalid filename. Must be one of: ${validFilenames.join(', ')}` 
      });
    }
    
    // Ensure story directory exists
    await fs.ensureDir(STORY_DIR);
    
    // Write file
    const filePath = path.join(STORY_DIR, filename);
    await fs.writeFile(filePath, content, 'utf-8');
    
    res.json({
      success: true,
      filename,
      message: `File ${filename} saved successfully`
    });
  } catch (error) {
    console.error('Error saving file:', error);
    res.status(500).json({ 
      error: 'Failed to save file',
      message: error.message 
    });
  }
});

/**
 * List all files in the story directory
 * GET /api/files
 */
router.get('/', async (req, res) => {
  try {
    await fs.ensureDir(STORY_DIR);
    
    const files = await fs.readdir(STORY_DIR);
    const markdownFiles = files.filter(f => f.endsWith('.md'));
    
    res.json({
      success: true,
      files: markdownFiles
    });
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ 
      error: 'Failed to list files',
      message: error.message 
    });
  }
});

/**
 * Read a specific file
 * GET /api/files/:filename
 */
router.get('/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    
    // Validate filename
    const validFilenames = [
      'idea.md', 'characters.md', 'world.md', 'beats.md', 
      'scenes.md', 'onesheet.md', 'dialogue.md', 'screenplay.md'
    ];
    
    if (!validFilenames.includes(filename)) {
      return res.status(400).json({ 
        error: `Invalid filename. Must be one of: ${validFilenames.join(', ')}` 
      });
    }
    
    const filePath = path.join(STORY_DIR, filename);
    
    // Check if file exists
    const exists = await fs.pathExists(filePath);
    if (!exists) {
      return res.status(404).json({ 
        error: `File ${filename} not found` 
      });
    }
    
    const content = await fs.readFile(filePath, 'utf-8');
    
    res.json({
      success: true,
      filename,
      content
    });
  } catch (error) {
    console.error('Error reading file:', error);
    res.status(500).json({ 
      error: 'Failed to read file',
      message: error.message 
    });
  }
});

/**
 * Delete all story files (Clear All)
 * DELETE /api/files/clear
 */
router.delete('/clear', async (req, res) => {
  try {
    await fs.ensureDir(STORY_DIR);
    
    const files = await fs.readdir(STORY_DIR);
    const markdownFiles = files.filter(f => f.endsWith('.md'));
    
    // Delete each markdown file
    const deletedFiles = [];
    for (const filename of markdownFiles) {
      const filePath = path.join(STORY_DIR, filename);
      try {
        await fs.remove(filePath);
        deletedFiles.push(filename);
      } catch (err) {
        console.error(`Failed to delete ${filename}:`, err);
      }
    }
    
    res.json({
      success: true,
      message: `Deleted ${deletedFiles.length} file(s)`,
      deletedFiles
    });
  } catch (error) {
    console.error('Error clearing files:', error);
    res.status(500).json({ 
      error: 'Failed to clear files',
      message: error.message 
    });
  }
});

export default router;


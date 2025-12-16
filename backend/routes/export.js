import express from 'express';
import { exportAsZip, exportAsPDF, exportSingleFile } from '../services/exportService.js';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.join(__dirname, '../../story');

const router = express.Router();

/**
 * Export all files as ZIP
 * GET /api/export/zip
 * POST /api/export/zip (with files in body)
 */
router.get('/zip', async (req, res) => {
  try {
    // Load files from disk
    const files = {};
    const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];
    
    for (const fileType of fileTypes) {
      const filename = `${fileType}.md`;
      const filePath = path.join(STORY_DIR, filename);
      
      if (await fs.pathExists(filePath)) {
        files[fileType] = await fs.readFile(filePath, 'utf-8');
      }
    }

    if (Object.keys(files).length === 0) {
      return res.status(404).json({
        error: 'No story files found to export'
      });
    }

    await exportAsZip(files, res);
  } catch (error) {
    console.error('Error exporting ZIP:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to export ZIP',
        message: error.message
      });
    }
  }
});

router.post('/zip', async (req, res) => {
  try {
    const { files } = req.body;
    
    if (!files || Object.keys(files).length === 0) {
      return res.status(400).json({
        error: 'No files provided to export'
      });
    }

    await exportAsZip(files, res);
  } catch (error) {
    console.error('Error exporting ZIP:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to export ZIP',
        message: error.message
      });
    }
  }
});

/**
 * Export all files as PDF
 * GET /api/export/pdf
 * POST /api/export/pdf (with files in body)
 */
router.get('/pdf', async (req, res) => {
  try {
    // Load files from disk
    const files = {};
    const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];
    
    for (const fileType of fileTypes) {
      const filename = `${fileType}.md`;
      const filePath = path.join(STORY_DIR, filename);
      
      if (await fs.pathExists(filePath)) {
        files[fileType] = await fs.readFile(filePath, 'utf-8');
      }
    }

    if (Object.keys(files).length === 0) {
      return res.status(404).json({
        error: 'No story files found to export'
      });
    }

    await exportAsPDF(files, res);
  } catch (error) {
    console.error('Error exporting PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to export PDF',
        message: error.message
      });
    }
  }
});

router.post('/pdf', async (req, res) => {
  try {
    const { files } = req.body;
    
    if (!files || Object.keys(files).length === 0) {
      return res.status(400).json({
        error: 'No files provided to export'
      });
    }

    await exportAsPDF(files, res);
  } catch (error) {
    console.error('Error exporting PDF:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to export PDF',
        message: error.message
      });
    }
  }
});

/**
 * Export single file
 * GET /api/export/file/:filename?format=md|txt
 */
router.get('/file/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const format = req.query.format || 'md';
    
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

    await exportSingleFile(filename, format, res);
  } catch (error) {
    console.error('Error exporting file:', error);
    res.status(500).json({
      error: 'Failed to export file',
      message: error.message
    });
  }
});

export default router;


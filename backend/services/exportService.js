import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import archiver from 'archiver';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.join(__dirname, '../../story');

/**
 * Export all story files as a ZIP archive
 * @param {Object} files - Object with fileType as key and content as value
 * @param {Object} res - Express response object
 */
export async function exportAsZip(files, res) {
  return new Promise((resolve, reject) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:16',message:'exportAsZip entry',data:{filesIsNull:files===null,filesKeys:files?Object.keys(files).length:0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    const archive = archiver('zip', {
      zlib: { level: 9 } // Maximum compression
    });

    // Set response headers
    res.attachment('story-export.zip');
    res.type('application/zip');

    // Pipe archive data to response
    archive.pipe(res);

    // Add files to archive
    const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];
    let filesAdded = 0;
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:32',message:'Starting file iteration',data:{filesIsNull:files===null,filesIsUndefined:files===undefined,filesType:typeof files},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    for (const fileType of fileTypes) {
      const filename = `${fileType}.md`;
      const content = files && typeof files === 'object' ? files[fileType] : null;
      
      if (content) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:37',message:'Adding file from files object',data:{fileType,contentLength:content.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        archive.append(content, { name: filename });
        filesAdded++;
      } else {
        // Try to load from disk if not provided
        const filePath = path.join(STORY_DIR, filename);
        if (fs.existsSync(filePath)) {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:42',message:'Adding file from disk',data:{fileType,filePath},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
          // #endregion
          archive.file(filePath, { name: filename });
          filesAdded++;
        } else {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:46',message:'File not found',data:{fileType,filePath},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
          // #endregion
        }
      }
    }
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:52',message:'Files added to archive',data:{filesAdded,totalFileTypes:fileTypes.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion

    // Add README to archive
    const readme = `# Story Export

Generated on: ${new Date().toISOString()}

This archive contains all story files:
- idea.md - Story concept and core conflict
- characters.md - Character profiles
- world.md - World building and setting
- beats.md - Story structure and beats
- scenes.md - Scene breakdowns
- dialogue.md - Dialogue drafts
- screenplay.md - Screenplay format

All files are in Markdown format and can be edited with any text editor.
`;
    archive.append(readme, { name: 'README.txt' });

    // Finalize archive
    archive.finalize();

    archive.on('end', () => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:69',message:'Archive finalized successfully',data:{filesAdded},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      resolve();
    });

    archive.on('error', (err) => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'exportService.js:72',message:'Archive error',data:{error:err.message,errorType:err.constructor.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      reject(err);
    });
  });
}

/**
 * Export story files as PDF
 * @param {Object} files - Object with fileType as key and content as value
 * @param {Object} res - Express response object
 */
export async function exportAsPDF(files, res) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margins: { top: 50, bottom: 50, left: 50, right: 50 }
      });

      // Set response headers
      res.attachment('story-export.pdf');
      res.type('application/pdf');

      // Pipe PDF to response
      doc.pipe(res);

    const FILE_LABELS = {
      'idea': 'Story Idea',
      'characters': 'Characters',
      'world': 'World & Setting',
      'beats': 'Story Beats',
      'scenes': 'Scenes',
      'dialogue': 'Dialogue',
      'screenplay': 'Screenplay'
    };

    const fileTypes = ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'];

    // Add title page
    doc.fontSize(24)
       .text('Story Export', { align: 'center' })
       .moveDown()
       .fontSize(12)
       .text(`Generated on: ${new Date().toLocaleString()}`, { align: 'center' })
       .addPage();

    // Add each file
    for (const fileType of fileTypes) {
      const content = files && typeof files === 'object' ? files[fileType] : null;
      
      if (!content) {
        // Try to load from disk
        const filePath = path.join(STORY_DIR, `${fileType}.md`);
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          addFileToPDF(doc, FILE_LABELS[fileType] || fileType, fileContent);
        }
      } else {
        addFileToPDF(doc, FILE_LABELS[fileType] || fileType, content);
      }
    }

      // Finalize PDF
      doc.end();

      // PDFDocument streams directly to response
      // Response will close when PDF is complete
      doc.on('end', () => {
        resolve();
      });

      doc.on('error', (err) => {
        reject(err);
      });
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Add a file section to PDF
 */
function addFileToPDF(doc, title, content) {
  // Add page break if not first page
  doc.addPage();

  // Add title
  doc.fontSize(18)
     .font('Helvetica-Bold')
     .text(title, { underline: true })
     .moveDown(0.5);

  // Convert markdown to plain text (simple conversion)
  const text = convertMarkdownToText(content);

  // Add content
  doc.fontSize(11)
     .font('Helvetica')
     .text(text, {
       align: 'left',
       indent: 0,
       lineGap: 2
     });
}

/**
 * Simple markdown to text converter
 */
function convertMarkdownToText(markdown) {
  if (!markdown) return '';
  
  return markdown
    // Remove markdown headers
    .replace(/^#+\s+/gm, '')
    // Remove markdown links but keep text
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
    // Remove markdown bold/italic
    .replace(/\*\*([^\*]+)\*\*/g, '$1')
    .replace(/\*([^\*]+)\*/g, '$1')
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    // Clean up extra whitespace
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Export single file
 * @param {string} filename - Filename to export
 * @param {string} format - Export format ('markdown', 'txt')
 * @param {Object} res - Express response object
 */
export async function exportSingleFile(filename, format, res) {
  const filePath = path.join(STORY_DIR, filename);
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`File ${filename} not found`);
  }

  const content = await fs.readFile(filePath, 'utf-8');
  const ext = format === 'txt' ? 'txt' : 'md';
  const exportFilename = filename.replace('.md', `.${ext}`);

  res.attachment(exportFilename);
  res.type(format === 'txt' ? 'text/plain' : 'text/markdown');
  res.send(content);
}


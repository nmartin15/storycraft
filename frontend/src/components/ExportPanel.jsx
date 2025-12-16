import React, { useState } from 'react';
import { exportStory } from '../api';
import './ExportPanel.css';

export function ExportPanel({ generatedContent }) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  // Auto-collapse on mobile
  React.useEffect(() => {
    const checkMobile = () => {
      setIsCollapsed(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleExport = async (format) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ExportPanel.jsx:9',message:'handleExport entry',data:{format,hasGeneratedContent:!!generatedContent,generatedContentKeys:generatedContent?Object.keys(generatedContent).length:0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    setIsExporting(true);
    setExportError(null);

    try {
      // Use generated content if available, otherwise export from saved files
      const files = generatedContent && Object.keys(generatedContent).length > 0
        ? generatedContent
        : null;

      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ExportPanel.jsx:17',message:'Before exportStory call',data:{format,filesKeys:files?Object.keys(files).length:0,filesIsNull:files===null},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      
      await exportStory(format, files);
      
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ExportPanel.jsx:19',message:'After exportStory call success',data:{format},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ExportPanel.jsx:21',message:'Export error caught',data:{error:error.message,errorType:error.constructor.name,format},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      setExportError(error.message || 'Export failed');
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="export-panel">
      <div className="export-header" onClick={() => setIsCollapsed(!isCollapsed)}>
        <h3>Export Story</h3>
        <button className="collapse-toggle" aria-label={isCollapsed ? 'Expand' : 'Collapse'}>
          {isCollapsed ? '▼' : '▲'}
        </button>
      </div>
      
      {!isCollapsed && (
        <>
          <p className="export-description">Download your story in various formats</p>
          
          <div className="export-buttons">
        <button
          className="export-btn export-zip"
          onClick={() => handleExport('zip')}
          disabled={isExporting}
        >
          {isExporting ? 'Exporting...' : '📦 Export as ZIP'}
        </button>
        
        <button
          className="export-btn export-pdf"
          onClick={() => handleExport('pdf')}
          disabled={isExporting}
        >
          {isExporting ? 'Exporting...' : '📄 Export as PDF'}
        </button>
      </div>

      {exportError && (
        <div className="export-error">
          Error: {exportError}
        </div>
      )}

          <div className="export-info">
            <small>
              ZIP: All files as Markdown • PDF: Formatted document
            </small>
          </div>
        </>
      )}
    </div>
  );
}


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
    setIsExporting(true);
    setExportError(null);

    try {
      // Use generated content if available, otherwise export from saved files
      const files = generatedContent && Object.keys(generatedContent).length > 0
        ? generatedContent
        : null;
      
      await exportStory(format, files);
    } catch (error) {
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


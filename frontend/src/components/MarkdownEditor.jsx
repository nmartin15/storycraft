import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';

export function MarkdownEditor({ content, onContentChange, onSave, filename, onRegenerate, onRegenerateWithDeps, isGenerating }) {
  const [isEditing, setIsEditing] = useState(true);
  const [editedContent, setEditedContent] = useState(content);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved', 'saving', 'unsaved'
  const [copyNotification, setCopyNotification] = useState(false);
  const autoSaveTimerRef = useRef(null);
  const lastSavedContentRef = useRef(content);

  React.useEffect(() => {
    setEditedContent(content);
    lastSavedContentRef.current = content;
    setSaveStatus('saved');
  }, [content]);

  // Auto-save functionality
  useEffect(() => {
    // Clear any existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Don't auto-save if content hasn't changed
    if (editedContent === lastSavedContentRef.current) {
      setSaveStatus('saved');
      return;
    }

    // Mark as unsaved
    setSaveStatus('unsaved');

    // Set up auto-save timer (30 seconds)
    // Use current values to avoid closure issues
    const currentContent = editedContent;
    const currentFilename = filename;
    const currentOnSave = onSave;
    
    autoSaveTimerRef.current = setTimeout(async () => {
      // Check if content still changed
      if (currentContent === lastSavedContentRef.current) {
        setSaveStatus('saved');
        return;
      }

      setSaveStatus('saving');
      try {
        await currentOnSave(currentFilename, currentContent);
        lastSavedContentRef.current = currentContent;
        setSaveStatus('saved');
      } catch (error) {
        console.error('Auto-save failed:', error);
        setSaveStatus('unsaved');
      }
    }, 30000);

    // Cleanup
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [editedContent, filename, onSave]);

  const handleAutoSave = async () => {
    if (editedContent === lastSavedContentRef.current) {
      setSaveStatus('saved');
      return;
    }

    setSaveStatus('saving');
    try {
      await onSave(filename, editedContent);
      lastSavedContentRef.current = editedContent;
      setSaveStatus('saved');
    } catch (error) {
      console.error('Auto-save failed:', error);
      setSaveStatus('unsaved');
    }
  };

  const handleSave = async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    setSaveStatus('saving');
    try {
      await onSave(filename, editedContent);
      lastSavedContentRef.current = editedContent;
      setSaveStatus('saved');
    } catch (error) {
      console.error('Save failed:', error);
      setSaveStatus('unsaved');
    }
  };

  const handleRegenerate = () => {
    // Pass the edited content for re-analysis
    onRegenerate(editedContent);
  };

  const handleRegenerateWithDeps = () => {
    // Regenerate this file and all dependent files
    if (onRegenerateWithDeps) {
      onRegenerateWithDeps(editedContent);
    } else {
      // Fallback to regular regenerate if cascade not available
      onRegenerate(editedContent);
    }
  };

  const handleContentChange = (newContent) => {
    setEditedContent(newContent);
    if (onContentChange) {
      onContentChange(newContent);
    }
  };

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(editedContent);
      // Show success notification
      setCopyNotification(true);
      setTimeout(() => setCopyNotification(false), 2000);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = editedContent;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopyNotification(true);
        setTimeout(() => setCopyNotification(false), 2000);
      } catch (err) {
        console.error('Fallback copy failed:', err);
        alert('Failed to copy to clipboard. Please try again.');
      }
      document.body.removeChild(textArea);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setEditedContent(text);
      handleContentChange(text);
      setSaveStatus('unsaved');
    } catch (error) {
      console.error('Failed to read from clipboard:', error);
      // Show prompt as fallback
      const text = prompt('Paste your content here:');
      if (text !== null) {
        setEditedContent(text);
        handleContentChange(text);
        setSaveStatus('unsaved');
      }
    }
  };

  // Determine which files depend on this one (for display)
  const getDependentFiles = (fileType) => {
    const dependencies = {
      'idea': ['characters', 'world', 'beats', 'scenes', 'onesheet', 'dialogue', 'screenplay'],
      'characters': ['beats', 'scenes', 'onesheet', 'dialogue', 'screenplay'],
      'world': ['beats', 'scenes', 'onesheet', 'screenplay'],
      'beats': ['scenes', 'onesheet', 'dialogue', 'screenplay'],
      'scenes': ['onesheet', 'dialogue', 'screenplay'],
      'onesheet': ['dialogue', 'screenplay'],
      'dialogue': ['screenplay'],
      'screenplay': []
    };
    return dependencies[fileType] || [];
  };

  const fileType = filename?.replace('.md', '') || '';
  const dependentFiles = getDependentFiles(fileType);

  return (
    <div className="markdown-editor">
      {dependentFiles.length > 0 && (
        <div className="dependency-warning-banner">
          <span className="warning-icon">⚠️</span>
          <span className="warning-text">
            <strong>Note:</strong> Regenerating this file may affect: {dependentFiles.map(ft => {
              const labels = {
                'characters': 'Characters',
                'world': 'World',
                'beats': 'Beats',
                'scenes': 'Scenes',
                'onesheet': 'OneSheet',
                'dialogue': 'Dialogue',
                'screenplay': 'Screenplay'
              };
              return labels[ft] || ft;
            }).join(', ')}
          </span>
        </div>
      )}
      <div className="editor-header">
        <div className="view-toggle">
          <button
            className={isEditing ? 'active' : ''}
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
          <button
            className={!isEditing ? 'active' : ''}
            onClick={() => setIsEditing(false)}
          >
            Preview
          </button>
        </div>
        <div className="editor-actions">
          <div className="save-status">
            {saveStatus === 'saved' && (
              <span className="save-status-indicator saved" title={`Saved to: story/${filename}`}>
                ● Saved to <code className="file-path">story/{filename}</code>
              </span>
            )}
            {saveStatus === 'saving' && <span className="save-status-indicator saving">● Saving...</span>}
            {saveStatus === 'unsaved' && <span className="save-status-indicator unsaved">● Unsaved changes</span>}
            {copyNotification && <span className="copy-notification">✓ Copied to clipboard!</span>}
          </div>
          <button
            onClick={handleCopyToClipboard}
            className="copy-btn"
            title="Copy to clipboard (for editing in Google Docs, etc.)"
          >
            📋 Copy
          </button>
          <button
            onClick={handlePasteFromClipboard}
            className="paste-btn"
            title="Paste from clipboard (after editing in Google Docs, etc.)"
          >
            📥 Paste
          </button>
          {onRegenerateWithDeps && dependentFiles.length > 0 && (
            <button
              onClick={handleRegenerateWithDeps}
              disabled={isGenerating}
              className="regenerate-cascade-btn"
              title={`Regenerate this file and all dependent files: ${dependentFiles.map(ft => {
                const labels = {
                  'characters': 'Characters',
                  'world': 'World',
                  'beats': 'Beats',
                  'scenes': 'Scenes',
                  'onesheet': 'OneSheet',
                  'dialogue': 'Dialogue',
                  'screenplay': 'Screenplay'
                };
                return labels[ft] || ft;
              }).join(', ')}`}
              style={{
                marginRight: '0.5rem',
                background: 'var(--warning)',
                color: 'white'
              }}
            >
              {isGenerating ? 'Regenerating...' : '🔄 Regenerate + Dependencies'}
            </button>
          )}
          <button
            onClick={handleRegenerate}
            disabled={isGenerating}
            className="regenerate-btn"
            title="Regenerate this file only (may affect dependent files - see warning)"
          >
            {isGenerating ? 'Regenerating...' : 'Regenerate'}
          </button>
          <button
            onClick={handleSave}
            className="save-btn"
            disabled={saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
      
      {isEditing ? (
        <textarea
          className="markdown-textarea"
          value={editedContent}
          onChange={(e) => handleContentChange(e.target.value)}
          placeholder="Markdown content will appear here..."
        />
      ) : (
        <div className="markdown-preview">
          <ReactMarkdown>{editedContent}</ReactMarkdown>
        </div>
      )}
    </div>
  );
}


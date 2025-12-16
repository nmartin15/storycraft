import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ModeToggle } from './components/ModeToggle';
import { FileSelector } from './components/FileSelector';
import { InputBox } from './components/InputBox';
import { MarkdownEditor } from './components/MarkdownEditor';
import { ValidationPanel } from './components/ValidationPanel';
import { ProgressIndicator } from './components/ProgressIndicator';
import { ExportPanel } from './components/ExportPanel';
import { generateSingle, generateAll, saveFile, listFiles, readFile, clearAllFiles } from './api';
import './App.css';

const FILE_TYPE_TO_FILENAME = {
  'idea': 'idea.md',
  'characters': 'characters.md',
  'world': 'world.md',
  'beats': 'beats.md',
  'scenes': 'scenes.md',
  'onesheet': 'onesheet.md',
  'dialogue': 'dialogue.md',
  'screenplay': 'screenplay.md'
};

const FILE_LABELS = {
  'idea': 'Idea',
  'characters': 'Characters',
  'world': 'World & Setting',
  'beats': 'Story Beats',
  'scenes': 'Scenes',
  'onesheet': 'OneSheet',
  'dialogue': 'Dialogue',
  'screenplay': 'Screenplay'
};

/**
 * File dependencies - which files each file type needs as context
 * Matches backend storyConfig.js
 */
const FILE_DEPENDENCIES = {
  'idea': [],
  'characters': ['idea'],
  'world': ['idea'],
  'beats': ['idea', 'characters', 'world'],
  'scenes': ['idea', 'characters', 'world', 'beats'],
  'onesheet': ['idea', 'characters', 'world', 'beats', 'scenes'],
  'dialogue': ['idea', 'characters', 'scenes'],
  'screenplay': ['idea', 'characters', 'world', 'beats', 'scenes']
};

/**
 * Files that depend on a given file (reverse dependency)
 */
const DEPENDENT_FILES = {
  'idea': ['characters', 'world', 'beats', 'scenes', 'onesheet', 'dialogue', 'screenplay'],
  'characters': ['beats', 'scenes', 'onesheet', 'dialogue', 'screenplay'],
  'world': ['beats', 'scenes', 'onesheet', 'screenplay'],
  'beats': ['scenes', 'onesheet', 'dialogue', 'screenplay'],
  'scenes': ['onesheet', 'dialogue', 'screenplay'],
  'onesheet': [],
  'dialogue': ['screenplay'],
  'screenplay': []
};

/**
 * Gather context for a file type from generated content
 * @param {string} fileType - The file type being generated
 * @param {Object} content - Object with fileType as key and content as value
 * @returns {Object} - Context object with dependency file contents
 */
const gatherContext = (fileType, content) => {
  const deps = FILE_DEPENDENCIES[fileType] || [];
  return deps.reduce((ctx, dep) => {
    if (content[dep]) {
      ctx[dep] = content[dep];
    }
    return ctx;
  }, {});
};

/**
 * Prune context to reduce token usage
 * Extracts only essential parts of dependency files
 * @param {Object} context - Full context object
 * @returns {Object} - Pruned context object
 */
const pruneContext = (context) => {
  return Object.entries(context).reduce((pruned, [type, content]) => {
    if (!content) return pruned;

    if (type === 'characters') {
      // Extract character names and basic info
      const characterMatches = content.match(/##\s+(?:Protagonist|Antagonist|Supporting Characters?)[\s\S]*?(?=##|$)/gi) || [];
      pruned[type] = characterMatches.slice(0, 10).join('\n\n'); // Limit to first 10 characters
    } else if (type === 'beats') {
      // Extract just beat titles and key points
      const beatMatches = content.match(/^- .+$/gm) || [];
      const actMatches = content.match(/## Act [I\d]+[\s\S]*?(?=##|$)/gi) || [];
      pruned[type] = actMatches.slice(0, 3).join('\n\n') + '\n\n' + beatMatches.slice(0, 20).join('\n');
    } else if (type === 'scenes') {
      // Extract scene headers and summaries
      const sceneMatches = content.match(/## Scene \d+[^\n]*\n[\s\S]*?(?=##|$)/gi) || [];
      pruned[type] = sceneMatches.slice(0, 10).map(s => {
        // Keep first 200 chars of each scene
        const lines = s.split('\n');
        return lines[0] + '\n' + lines.slice(1, 10).join('\n').substring(0, 200);
      }).join('\n\n');
    } else {
      // For other types, keep full content but limit length
      pruned[type] = content.length > 2000 ? content.substring(0, 2000) + '...' : content;
    }
    return pruned;
  }, {});
};

function App() {
  const [mode, setMode] = useState('step-by-step');
  const [selectedFile, setSelectedFile] = useState('');
  const [input, setInput] = useState('');
  const [generatedContent, setGeneratedContent] = useState({});
  const [currentFile, setCurrentFile] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [savedFiles, setSavedFiles] = useState(new Set());
  const [progressClientId, setProgressClientId] = useState(null);
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);

  // Memoized dependency context for current file
  const dependencyContext = useMemo(() => {
    if (!currentFile) return null;
    return gatherContext(currentFile, generatedContent);
  }, [currentFile, generatedContent]);

  // Memoized consistency validation
  const validationResults = useMemo(() => {
    const issues = [];
    
    // Extract character names from characters.md
    const charactersContent = generatedContent['characters'];
    const characterNames = new Set();
    if (charactersContent) {
      const nameMatches = charactersContent.match(/### Name\s*\n([^\n]+)/gi);
      if (nameMatches) {
        nameMatches.forEach(match => {
          const name = match.match(/### Name\s*\n([^\n]+)/i)?.[1]?.trim();
          if (name) characterNames.add(name.toLowerCase());
        });
      }
    }

    // Check dialogue and screenplay for unknown character references
    ['dialogue', 'screenplay'].forEach(type => {
      const content = generatedContent[type];
      if (content && characterNames.size > 0) {
        // Find capitalized words that appear multiple times (likely character names)
        const wordRegex = /\b([A-Z][a-z]+)\b/g;
        const wordCounts = new Map();
        let match;
        
        while ((match = wordRegex.exec(content)) !== null) {
          const word = match[1];
          if (word.length > 2) {
            wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
          }
        }
        
        // Check for unknown character names
        for (const [word, count] of wordCounts.entries()) {
          if (count >= 2 && !characterNames.has(word.toLowerCase())) {
            const commonWords = new Set(['the', 'and', 'but', 'for', 'with', 'from', 'that', 'this', 'Scene', 'Act']);
            if (!commonWords.has(word.toLowerCase())) {
              issues.push({
                type: 'unknown_character',
                file: type,
                character: word,
                severity: 'warning'
              });
            }
          }
        }
      }
    });

    // Check plot alignment between beats and scenes
    if (generatedContent['beats'] && generatedContent['scenes']) {
      const beatsContent = generatedContent['beats'];
      const scenesContent = generatedContent['scenes'];
      const actMatches = beatsContent.match(/## Act ([I\d]+)/gi) || [];
      const knownActs = new Set(actMatches.map(m => m.match(/## Act ([I\d]+)/i)?.[1]));
      
      const sceneActRefs = scenesContent.match(/Act [I\d]+/gi) || [];
      sceneActRefs.forEach(ref => {
        const actNum = ref.match(/Act ([I\d]+)/i)?.[1];
        if (actNum && !knownActs.has(actNum)) {
          issues.push({
            type: 'plot_mismatch',
            file: 'scenes',
            message: `Scene references ${ref} which is not in story beats`,
            severity: 'error'
          });
        }
      });
    }

    return issues;
  }, [generatedContent]);

  // Load saved files on app startup (survives page refresh)
  useEffect(() => {
    const loadSavedFiles = async () => {
      try {
        setIsLoadingFiles(true);
        const filesList = await listFiles();
        
        if (filesList.success && filesList.files && filesList.files.length > 0) {
          const loadedContent = {};
          const savedSet = new Set();
          
          // Load each saved file
          for (const filename of filesList.files) {
            try {
              const fileData = await readFile(filename);
              if (fileData.success && fileData.content) {
                // Convert filename to fileType (e.g., 'idea.md' -> 'idea')
                const fileType = filename.replace('.md', '');
                loadedContent[fileType] = fileData.content;
                savedSet.add(filename);
              }
            } catch (err) {
              console.warn(`Failed to load ${filename}:`, err);
            }
          }
          
          // Restore state if we found saved files
          if (Object.keys(loadedContent).length > 0) {
            setGeneratedContent(loadedContent);
            setSavedFiles(savedSet);
            // Set current file to first available file
            const firstFile = Object.keys(loadedContent)[0];
            setCurrentFile(firstFile);
            // Switch to quick-start mode if multiple files exist
            if (Object.keys(loadedContent).length > 1) {
              setMode('quick-start');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load saved files:', err);
        // Don't show error to user - just continue without saved files
      } finally {
        setIsLoadingFiles(false);
      }
    };

    loadSavedFiles();
  }, []); // Run once on mount

  const handleGenerate = async () => {
    if (!input.trim()) {
      setError('Please enter some input first');
      return;
    }

    if (mode === 'step-by-step') {
      if (!selectedFile) {
        setError('Please select a file type first');
        return;
      }
      
      setIsGenerating(true);
      setError(null);
      
      try {
        // Gather context for this file type
        const context = gatherContext(selectedFile, generatedContent);
        const prunedContext = pruneContext(context);
        
        const result = await generateSingle(selectedFile, input, false, prunedContext);
        if (result.success && result.content) {
          setGeneratedContent({ ...generatedContent, [selectedFile]: result.content });
          setCurrentFile(selectedFile);
        } else {
          throw new Error('Invalid response from server');
        }
      } catch (err) {
        setError(err.message || 'Failed to generate file. Please check your connection and try again.');
        console.error('Generation error:', err);
      } finally {
        setIsGenerating(false);
      }
    } else {
      // Quick Start mode
      setIsGenerating(true);
      setError(null);
      
      // Generate unique client ID for progress tracking
      const clientId = `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      setProgressClientId(clientId);
      
      // Small delay to ensure ProgressIndicator mounts and establishes SSE connection
      await new Promise(resolve => setTimeout(resolve, 300));
      
      try {
        const result = await generateAll(input, clientId);
        
        // If progress tracking is enabled, wait for completion via SSE
        // Otherwise, use the immediate result
        if (result.success && result.files) {
          setGeneratedContent(result.files);
          setCurrentFile('idea');
          
          // Auto-save all generated files immediately
          const savedSet = new Set();
          for (const [fileType, content] of Object.entries(result.files)) {
            const filename = FILE_TYPE_TO_FILENAME[fileType];
            if (filename && content) {
              try {
                await saveFile(filename, content);
                savedSet.add(filename);
              } catch (err) {
                console.error(`Failed to auto-save ${filename}:`, err);
              }
            }
          }
          setSavedFiles(savedSet);
          
          setIsGenerating(false);
          setProgressClientId(null);
        } else if (result.success && result.clientId) {
          // Progress tracking active, wait for completion
          // ProgressIndicator will handle completion
        } else {
          throw new Error('Invalid response from server');
        }
      } catch (err) {
        setError(err.message || 'Failed to generate files. Please check your connection and try again.');
        console.error('Generation error:', err);
        setIsGenerating(false);
        setProgressClientId(null);
      }
    }
  };

  const handleSave = useCallback(async (filename, content) => {
    try {
      setError(null);
      await saveFile(filename, content);
      
      const newSavedFiles = new Set([...savedFiles, filename]);
      setSavedFiles(newSavedFiles);
      
      // Show success message without blocking
      const successMsg = document.createElement('div');
      successMsg.className = 'success-message';
      successMsg.textContent = `✓ ${filename} saved successfully!`;
      successMsg.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: var(--bg-secondary); color: var(--success); padding: 1rem 1.5rem; border-radius: 12px; z-index: 1000; border: 1px solid var(--border); box-shadow: var(--shadow-lg); font-weight: 500;';
      document.body.appendChild(successMsg);
      setTimeout(() => {
        successMsg.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
          document.body.removeChild(successMsg);
        }, 300);
      }, 3000);
    } catch (err) {
      setError(err.message || 'Failed to save file');
    }
  }, [savedFiles]);

  const handleRegenerate = useCallback(async (editedContent) => {
    if (!currentFile) {
      setError('No file selected to regenerate');
      return;
    }

    // Check for required dependencies
    const requiredDeps = FILE_DEPENDENCIES[currentFile] || [];
    const missingDeps = requiredDeps.filter(d => !generatedContent[d]);

    if (missingDeps.length > 0) {
      const missingLabels = missingDeps.map(d => FILE_LABELS[d] || d).join(', ');
      setError(`Missing required dependencies: ${missingLabels}. Please generate these files first.`);
      return;
    }

    // Check for dependent files that might be affected
    const affected = DEPENDENT_FILES[currentFile] || [];
    if (affected.length > 0) {
      const affectedLabels = affected.map(ft => FILE_LABELS[ft] || ft);
      
      const warning = `⚠️ DEPENDENCY WARNING ⚠️\n\n` +
        `You are about to regenerate: ${FILE_LABELS[currentFile]}\n\n` +
        `IMPORTANT: The following files DEPEND on ${FILE_LABELS[currentFile]} and may become INCONSISTENT:\n\n` +
        affectedLabels.map(l => `  • ${l}`).join('\n') + `\n\n` +
        `WHAT THIS MEANS:\n` +
        `• These files reference content from ${FILE_LABELS[currentFile]}\n` +
        `• If you change ${FILE_LABELS[currentFile]}, those files may reference outdated information\n\n` +
        `Do you want to continue regenerating ${FILE_LABELS[currentFile]}?`;
      
      if (!window.confirm(warning)) {
        return; // User cancelled
      }
    }
    
    // Use edited content if provided, otherwise use original input
    const contentToAnalyze = editedContent || generatedContent[currentFile] || input;
    
    if (!contentToAnalyze || !contentToAnalyze.trim()) {
      setError('No content to regenerate. Please edit the file or provide input first.');
      return;
    }

    // Check if this is edited content (has markdown structure)
    const isEdited = editedContent && (editedContent.includes('##') || editedContent.includes('# ') || editedContent.includes('- '));

    setIsGenerating(true);
    setError(null);
    
    try {
      // Gather and prune context
      const context = gatherContext(currentFile, generatedContent);
      const prunedContext = pruneContext(context);
      
      // Regenerate ONLY the current file using generateSingle
      const result = await generateSingle(currentFile, contentToAnalyze, isEdited, prunedContext);
      if (result.success && result.content) {
        // Only update the current file in generatedContent
        setGeneratedContent({ ...generatedContent, [currentFile]: result.content });
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (err) {
      setError(err.message || 'Failed to regenerate file. Please check your connection and try again.');
      console.error('Regeneration error:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [currentFile, generatedContent, input]);

  const handleRegenerateWithDeps = useCallback(async (editedContent) => {
    if (!currentFile) {
      setError('No file selected to regenerate');
      return;
    }

    // First regenerate the current file
    await handleRegenerate(editedContent);
    
    // Then regenerate all affected files
    const affected = DEPENDENT_FILES[currentFile] || [];
    if (affected.length === 0) {
      return; // No dependent files
    }

    const confirmed = window.confirm(
      `Regenerate ${affected.length} dependent file(s)?\n\n` +
      `This will regenerate: ${affected.map(ft => FILE_LABELS[ft] || ft).join(', ')}\n\n` +
      `This may take a while. Continue?`
    );

    if (!confirmed) {
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      for (const fileType of affected) {
        // Check if file exists and has required dependencies
        if (!generatedContent[fileType]) continue;
        
        const requiredDeps = FILE_DEPENDENCIES[fileType] || [];
        const missingDeps = requiredDeps.filter(d => !generatedContent[d]);
        if (missingDeps.length > 0) {
          console.warn(`Skipping ${fileType}: missing dependencies ${missingDeps.join(', ')}`);
          continue;
        }

        // Gather context for this file
        const context = gatherContext(fileType, generatedContent);
        const prunedContext = pruneContext(context);
        
        // Regenerate with context
        const result = await generateSingle(fileType, input || generatedContent[fileType], false, prunedContext);
        if (result.success && result.content) {
          setGeneratedContent(prev => ({ ...prev, [fileType]: result.content }));
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to regenerate dependent files');
      console.error('Cascade regeneration error:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [currentFile, generatedContent, input, handleRegenerate]);

  const handleSyncAll = useCallback(async () => {
    const confirmed = window.confirm(
      `Sync all files with their dependencies?\n\n` +
      `This will regenerate all files that have dependencies, ensuring consistency.\n\n` +
      `This may take a while. Continue?`
    );

    if (!confirmed) {
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      // Get all files that have dependencies and exist
      const filesToSync = Object.entries(FILE_DEPENDENCIES)
        .filter(([fileType, deps]) => {
          if (deps.length === 0) return false; // Skip files with no dependencies
          if (!generatedContent[fileType]) return false; // Skip files that don't exist
          
          // Check if all dependencies exist
          return deps.every(dep => generatedContent[dep]);
        })
        .map(([fileType]) => fileType);

      if (filesToSync.length === 0) {
        setError('No files to sync. Ensure all dependency files are generated.');
        setIsGenerating(false);
        return;
      }

      for (const fileType of filesToSync) {
        // Gather and prune context
        const context = gatherContext(fileType, generatedContent);
        const prunedContext = pruneContext(context);
        
        // Regenerate with context
        const result = await generateSingle(
          fileType,
          input || generatedContent[fileType],
          false,
          prunedContext
        );
        
        if (result.success && result.content) {
          setGeneratedContent(prev => ({ ...prev, [fileType]: result.content }));
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to sync files');
      console.error('Sync all error:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [generatedContent, input]);

  const handleFileNavigation = useCallback((fileType) => {
    setCurrentFile(fileType);
  }, []);

  const handleClearAll = useCallback(async () => {
    // Confirm with user
    const fileCount = Object.keys(generatedContent).length;
    if (fileCount === 0) {
      return; // Nothing to clear
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete all ${fileCount} story file(s)?\n\n` +
      `This will permanently delete:\n` +
      `${Object.keys(generatedContent).map(ft => `- ${FILE_TYPE_TO_FILENAME[ft]}`).join('\n')}\n\n` +
      `This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setError(null);
      await clearAllFiles();
      
      // Clear all state
      setGeneratedContent({});
      setCurrentFile(null);
      setSavedFiles(new Set());
      setInput('');
      setMode('step-by-step');
      setSelectedFile('');
      
      // Show success message
      const successMsg = document.createElement('div');
      successMsg.className = 'success-message';
      successMsg.textContent = '✓ All files cleared successfully!';
      successMsg.style.cssText = 'position: fixed; bottom: 20px; right: 20px; background: var(--bg-secondary); color: var(--success); padding: 1rem 1.5rem; border-radius: 12px; z-index: 1000; border: 1px solid var(--border); box-shadow: var(--shadow-lg); font-weight: 500;';
      document.body.appendChild(successMsg);
      setTimeout(() => {
        successMsg.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
          document.body.removeChild(successMsg);
        }, 300);
      }, 3000);
    } catch (err) {
      setError(err.message || 'Failed to clear files');
      console.error('Clear all error:', err);
    }
  }, [generatedContent]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <img src="/logo.svg" alt="StoryCraft" style={{ width: '32px', height: '32px' }} />
            <h1>StoryCraft</h1>
          </div>
          <p className="subtitle">Transform freeform input into conflict-embedded Markdown files</p>
        </div>
        <Link to="/" className="header-link">View Pricing</Link>
      </header>

      <div className="app-container">
        <div className="left-panel">
          <ModeToggle mode={mode} onModeChange={setMode} />
          
          {mode === 'step-by-step' && (
            <FileSelector
              selectedFile={selectedFile}
              onFileChange={setSelectedFile}
              disabled={isGenerating}
            />
          )}

          <InputBox
            value={input}
            onChange={setInput}
            fileType={selectedFile}
            mode={mode}
          />

          <button
            className="generate-btn"
            onClick={handleGenerate}
            disabled={isGenerating || (mode === 'step-by-step' && !selectedFile)}
          >
            {isGenerating
              ? 'Generating...'
              : mode === 'quick-start'
              ? 'Generate All Files'
              : 'Generate File'}
          </button>

          {error && <div className="error">{error}</div>}

          {progressClientId && (
            <ProgressIndicator
              clientId={progressClientId}
              onComplete={async (result) => {
                if (result && result.files) {
                  setGeneratedContent(result.files);
                  setCurrentFile('idea');
                  
                  // Auto-save all generated files immediately
                  const savedSet = new Set();
                  for (const [fileType, content] of Object.entries(result.files)) {
                    const filename = FILE_TYPE_TO_FILENAME[fileType];
                    if (filename && content) {
                      try {
                        await saveFile(filename, content);
                        savedSet.add(filename);
                      } catch (err) {
                        console.error(`Failed to auto-save ${filename}:`, err);
                      }
                    }
                  }
                  setSavedFiles(savedSet);
                }
                setIsGenerating(false);
                setProgressClientId(null);
              }}
              onError={(errorMsg) => {
                setError(errorMsg || 'Generation failed');
                setIsGenerating(false);
                setProgressClientId(null);
              }}
            />
          )}

          {Object.keys(generatedContent).length > 0 && (
            <>
              <div className="files-loaded-header">
                <div className="files-count">
                  {Object.keys(generatedContent).length} file(s) loaded
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    className="sync-all-btn"
                    onClick={handleSyncAll}
                    disabled={isGenerating}
                    title="Regenerate all files with their dependencies to ensure consistency"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.85rem',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      cursor: isGenerating ? 'not-allowed' : 'pointer',
                      opacity: isGenerating ? 0.5 : 1
                    }}
                  >
                    🔄 Sync All
                  </button>
                  <button
                    className="clear-all-btn"
                    onClick={handleClearAll}
                    title="Delete all story files and start fresh"
                  >
                    🗑️ Clear All
                  </button>
                </div>
              </div>
              <ExportPanel generatedContent={generatedContent} />
              <ValidationPanel 
                generatedContent={generatedContent}
                validationResults={validationResults}
              />
            </>
          )}
        </div>

        <div className="right-panel">
          {mode === 'quick-start' && Object.keys(generatedContent).length > 0 && (
            <div className="file-navigation">
              <h3>Generated Files:</h3>
              <div className="file-tabs">
                {Object.keys(generatedContent).map(fileType => (
                  <button
                    key={fileType}
                    className={`file-tab ${currentFile === fileType ? 'active' : ''}`}
                    onClick={() => handleFileNavigation(fileType)}
                  >
                    {FILE_LABELS[fileType]}
                    {savedFiles.has(FILE_TYPE_TO_FILENAME[fileType]) && ' ✓'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {currentFile && generatedContent[currentFile] && (
            <div className="editor-container">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderBottom: '1px solid var(--border)' }}>
                <h2 style={{ margin: 0 }}>{FILE_LABELS[currentFile]}</h2>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {dependencyContext && Object.keys(dependencyContext).length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      📚 Context: {Object.keys(dependencyContext).map(d => FILE_LABELS[d] || d).join(', ')}
                    </div>
                  )}
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontFamily: 'JetBrains Mono, monospace' }}>
                    📁 <code style={{ background: 'rgba(99, 102, 241, 0.15)', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
                      story/{FILE_TYPE_TO_FILENAME[currentFile]}
                    </code>
                  </div>
                </div>
              </div>
              <MarkdownEditor
                content={generatedContent[currentFile]}
                onContentChange={(content) => {
                  setGeneratedContent({
                    ...generatedContent,
                    [currentFile]: content
                  });
                }}
                onSave={handleSave}
                filename={FILE_TYPE_TO_FILENAME[currentFile]}
                onRegenerate={(editedContent) => handleRegenerate(editedContent)}
                onRegenerateWithDeps={(editedContent) => handleRegenerateWithDeps(editedContent)}
                isGenerating={isGenerating}
              />
            </div>
          )}

          {isLoadingFiles && (
            <div className="empty-state">
              <p>Loading saved files...</p>
            </div>
          )}

          {!isLoadingFiles && !currentFile && Object.keys(generatedContent).length === 0 && (
            <div className="empty-state">
              <p>Generated files will appear here.</p>
              <p>Enter your story input and click "Generate" to get started.</p>
              <p style={{ marginTop: '1rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                💡 Tip: Files are automatically saved. Refresh the page to reload them.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;

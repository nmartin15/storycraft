import React, { useState, useEffect } from 'react';
import { validateStory, getValidationSummary } from '../api';
import './ValidationPanel.css';

export function ValidationPanel({ generatedContent, onValidate }) {
  const [validation, setValidation] = useState(null);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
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

  const handleValidate = async () => {
    setIsValidating(true);
    setError(null);
    
    try {
      // Use generated content if available, otherwise validate saved files
      const files = generatedContent && Object.keys(generatedContent).length > 0
        ? generatedContent
        : null;
      
      const result = await validateStory(files);
      setValidation(result.validation);
      setShowDetails(true);
      
      if (onValidate) {
        onValidate(result.validation);
      }
    } catch (err) {
      setError(err.message || 'Failed to validate story');
      console.error('Validation error:', err);
    } finally {
      setIsValidating(false);
    }
  };

  // Auto-validate when content changes (debounced)
  useEffect(() => {
    if (generatedContent && Object.keys(generatedContent).length > 0) {
      const timer = setTimeout(() => {
        handleValidate();
      }, 2000); // Wait 2 seconds after content changes
      
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatedContent]);

  if (!validation && !isValidating && !error) {
    return (
      <div className="validation-panel">
        <div className="validation-header" onClick={() => setIsCollapsed(!isCollapsed)}>
          <h3>Validation</h3>
          <button className="collapse-toggle" aria-label={isCollapsed ? 'Expand' : 'Collapse'}>
            {isCollapsed ? '▼' : '▲'}
          </button>
        </div>
        {!isCollapsed && (
          <button 
            className="validate-btn"
            onClick={handleValidate}
            disabled={isValidating}
          >
            {isValidating ? 'Validating...' : 'Validate Story Consistency'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="validation-panel">
      <div className="validation-header" onClick={() => setIsCollapsed(!isCollapsed)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h3>Validation</h3>
          {validation && (
            <div className={`validation-status ${validation.valid ? 'valid' : 'invalid'}`}>
              {validation.valid ? '✓ Valid' : '✗ Issues Found'}
            </div>
          )}
        </div>
        <button className="collapse-toggle" aria-label={isCollapsed ? 'Expand' : 'Collapse'}>
          {isCollapsed ? '▼' : '▲'}
        </button>
      </div>
      
      {!isCollapsed && (
        <>
          <button 
            className="validate-btn"
            onClick={handleValidate}
            disabled={isValidating}
          >
            {isValidating ? 'Validating...' : 'Re-validate'}
          </button>

          {error && (
            <div className="validation-error">
              Error: {error}
            </div>
          )}

          {validation && (
            <div className="validation-results">
          <div className="validation-summary">
            <div className="summary-item">
              <span className="label">Issues:</span>
              <span className={`value ${validation.summary.totalIssues > 0 ? 'error' : ''}`}>
                {validation.summary.totalIssues}
              </span>
            </div>
            <div className="summary-item">
              <span className="label">Warnings:</span>
              <span className={`value ${validation.summary.totalWarnings > 0 ? 'warning' : ''}`}>
                {validation.summary.totalWarnings}
              </span>
            </div>
            <div className="summary-item">
              <span className="label">Characters:</span>
              <span className="value">{validation.summary.characterCount}</span>
            </div>
            <div className="summary-item">
              <span className="label">Scenes:</span>
              <span className="value">{validation.summary.sceneCount}</span>
            </div>
          </div>

          {showDetails && (
            <div className="validation-details">
              {validation.issues.length > 0 && (
                <div className="issues-section">
                  <h4>Issues ({validation.issues.length})</h4>
                  <ul>
                    {validation.issues.map((issue, idx) => (
                      <li key={idx} className="issue-item">
                        <span className="issue-file">{issue.file}.md</span>
                        <span className="issue-message">{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {validation.warnings.length > 0 && (
                <div className="warnings-section">
                  <h4>Warnings ({validation.warnings.length})</h4>
                  <ul>
                    {validation.warnings.map((warning, idx) => (
                      <li key={idx} className="warning-item">
                        <span className="warning-file">{warning.file}.md</span>
                        <span className="warning-message">{warning.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {validation.issues.length === 0 && validation.warnings.length === 0 && (
                <div className="validation-success">
                  ✓ All files are consistent! No issues found.
                </div>
              )}
            </div>
          )}
            </div>
          )}

          <button 
            className="toggle-details-btn"
            onClick={() => setShowDetails(!showDetails)}
          >
            {showDetails ? 'Hide Details' : 'Show Details'}
          </button>
        </>
      )}
    </div>
  );
}


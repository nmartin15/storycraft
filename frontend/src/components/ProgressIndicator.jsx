import React, { useState, useEffect } from 'react';
import './ProgressIndicator.css';

export function ProgressIndicator({ clientId, onComplete, onError }) {
  const [progress, setProgress] = useState({
    fileType: null,
    current: 0,
    total: 8,
    progress: 0,
    status: 'Starting...',
    type: null
  });
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:15',message:'ProgressIndicator effect triggered',data:{clientId,hasOnComplete:!!onComplete,hasOnError:!!onError},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    if (!clientId) return;

    setIsActive(true);
    const eventSource = new EventSource(`/api/progress/${clientId}`);
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:19',message:'EventSource created',data:{clientId,readyState:eventSource.readyState},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion

    eventSource.onmessage = (event) => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:21',message:'EventSource message received',data:{eventDataLength:event.data?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'connected') {
          setProgress(prev => ({ ...prev, status: 'Connected...' }));
        } else if (data.type === 'file_progress') {
          setProgress({
            fileType: data.fileType,
            current: data.current,
            total: data.total,
            progress: data.progress,
            status: data.status,
            type: 'file'
          });
        } else if (data.type === 'scene_progress') {
          setProgress({
            fileType: data.fileType,
            sceneCurrent: data.sceneCurrent,
            sceneTotal: data.sceneTotal,
            progress: data.progress,
            status: data.status,
            type: 'scene'
          });
        } else if (data.type === 'complete') {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:45',message:'Complete message received',data:{hasResult:!!data.result,resultFilesCount:data.result?.files?Object.keys(data.result.files).length:0,hasOnComplete:!!onComplete},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          setProgress(prev => ({ ...prev, progress: 100, status: 'Complete!' }));
          setIsActive(false);
          eventSource.close();
          if (onComplete) {
            onComplete(data.result);
          }
        } else if (data.type === 'error') {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:52',message:'Error message received',data:{error:data.error,hasOnError:!!onError},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          setIsActive(false);
          eventSource.close();
          if (onError) {
            onError(data.error);
          }
        }
      } catch (error) {
        console.error('Error parsing progress data:', error);
      }
    };

    eventSource.onerror = (error) => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:64',message:'EventSource error',data:{readyState:eventSource.readyState,hasOnError:!!onError},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.error('EventSource error:', error);
      setIsActive(false);
      eventSource.close();
      if (onError) {
        onError('Connection lost. Please try again.');
      }
    };

    return () => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ProgressIndicator.jsx:73',message:'ProgressIndicator cleanup',data:{clientId,readyState:eventSource.readyState},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      eventSource.close();
    };
  }, [clientId, onComplete, onError]);

  if (!isActive && progress.progress === 0) {
    return null;
  }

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

  return (
    <div className="progress-indicator">
      <div className="progress-header">
        <h3>Generating Story Files</h3>
        <span className="progress-percentage">{progress.progress}%</span>
      </div>
      
      <div className="progress-bar-container">
        <div 
          className="progress-bar"
          style={{ width: `${progress.progress}%` }}
        />
      </div>

      <div className="progress-details">
        {progress.type === 'file' && (
          <>
            <div className="progress-status">
              {progress.current} of {progress.total} files
            </div>
            <div className="progress-file">
              {progress.fileType && FILE_LABELS[progress.fileType] && (
                <>Generating: <strong>{FILE_LABELS[progress.fileType]}</strong></>
              )}
            </div>
          </>
        )}
        {progress.type === 'scene' && (
          <>
            <div className="progress-status">
              Scene {progress.sceneCurrent} of {progress.sceneTotal}
            </div>
            <div className="progress-file">
              {progress.fileType && FILE_LABELS[progress.fileType] && (
                <>Generating: <strong>{FILE_LABELS[progress.fileType]}</strong></>
              )}
            </div>
          </>
        )}
        <div className="progress-message">{progress.status}</div>
      </div>
    </div>
  );
}


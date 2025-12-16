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
    if (!clientId) return;

    console.log('[ProgressIndicator] Setting up SSE connection for clientId:', clientId);
    console.log('[ProgressIndicator] EventSource URL:', `/api/progress/${clientId}`);
    setIsActive(true);
    const eventSource = new EventSource(`/api/progress/${clientId}`);

    eventSource.onopen = () => {
      console.log('[ProgressIndicator] SSE connection opened, readyState:', eventSource.readyState);
    };
    
    // Listen for 'connected' event (sent immediately by server)
    eventSource.addEventListener('connected', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[ProgressIndicator] SSE connected event received:', data);
        setProgress(prev => ({ ...prev, status: 'Connected...' }));
      } catch (error) {
        console.error('[ProgressIndicator] Error parsing connected event:', error);
      }
    });
    
    // Log initial readyState
    console.log('[ProgressIndicator] EventSource created, initial readyState:', eventSource.readyState);
    
    // Check readyState after a short delay
    setTimeout(() => {
      console.log('[ProgressIndicator] EventSource readyState after 100ms:', eventSource.readyState);
      if (eventSource.readyState === EventSource.CONNECTING) {
        console.log('[ProgressIndicator] Still connecting...');
      } else if (eventSource.readyState === EventSource.OPEN) {
        console.log('[ProgressIndicator] Connection is open!');
      } else if (eventSource.readyState === EventSource.CLOSED) {
        console.log('[ProgressIndicator] Connection is closed!');
      }
    }, 100);

    eventSource.onmessage = (event) => {
      try {
        console.log('[ProgressIndicator] Received message:', event.data);
        const data = JSON.parse(event.data);
        console.log('[ProgressIndicator] Parsed data:', data);
        
        // Note: 'connected' event is handled by addEventListener above
        if (data.type === 'file_progress') {
          console.log('[ProgressIndicator] File progress:', data.progress + '%', data.current + '/' + data.total);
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
          setProgress(prev => ({ ...prev, progress: 100, status: 'Complete!' }));
          setIsActive(false);
          eventSource.close();
          if (onComplete) {
            onComplete(data.result);
          }
        } else if (data.type === 'error') {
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
      console.error('[ProgressIndicator] EventSource error:', error);
      console.error('[ProgressIndicator] EventSource readyState:', eventSource.readyState);
      
      // EventSource will automatically retry (we set retry: 3000 on server)
      // Only close and call onError if connection is permanently closed
      if (eventSource.readyState === EventSource.CLOSED) {
        console.warn('[ProgressIndicator] Connection permanently closed, not retrying');
        setIsActive(false);
        eventSource.close();
        if (onError) {
          onError('Connection lost. The server may have restarted. Please try generating again.');
        }
      } else {
        // Connection is in CONNECTING state - EventSource will retry automatically
        console.log('[ProgressIndicator] Connection error, EventSource will retry automatically...');
        setProgress(prev => ({ ...prev, status: 'Reconnecting...' }));
      }
    };

    return () => {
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


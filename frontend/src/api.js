// Always use relative path - backend serves frontend on same port
const API_BASE = '/api';

/**
 * Generate a single file type
 * @param {string} fileType - The type of file to generate
 * @param {string} input - The input text (original or edited content)
 * @param {boolean} isRegeneration - Whether this is a regeneration of edited content
 * @param {Object} context - Optional context object with dependency file contents
 */
export async function generateSingle(fileType, input, isRegeneration = false, context = {}) {
  try {
    const response = await fetch(`${API_BASE}/generate/single`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fileType, input, isRegeneration, context })
    });
    
    if (!response.ok) {
      let errorMessage = 'Failed to generate file';
      try {
        const error = await response.json();
        errorMessage = error.error || error.message || errorMessage;
      } catch (e) {
        errorMessage = `Server error: ${response.status} ${response.statusText}`;
      }
      throw new Error(errorMessage);
    }
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text();
      throw new Error(`Invalid response format. Expected JSON, got: ${contentType}. Response: ${text.substring(0, 100)}`);
    }
    
    try {
      return await response.json();
    } catch (e) {
      const text = await response.text();
      throw new Error(`Failed to parse JSON response: ${e.message}. Response: ${text.substring(0, 200)}`);
    }
  } catch (error) {
    // Handle network errors (failed to fetch)
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Cascade generation - regenerate a file and all files that depend on it
 * @param {string} fileType - File type to regenerate
 * @param {string} input - Story input
 * @param {Object} context - Optional context object
 */
export async function generateCascade(fileType, input, context = {}) {
  try {
    const response = await fetch(`${API_BASE}/generate/cascade`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fileType, input, context })
    });
    
    if (!response.ok) {
      let errorMessage = 'Failed to cascade generate';
      try {
        const error = await response.json();
        errorMessage = error.error || error.message || errorMessage;
      } catch (e) {
        errorMessage = `Server error: ${response.status} ${response.statusText}`;
      }
      throw new Error(errorMessage);
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Validate story consistency
 * @param {Object} files - Object with fileType as key and content as value
 * @returns {Promise<Object>} - Validation results
 */
export async function validateConsistency(files) {
  try {
    const response = await fetch(`${API_BASE}/generate/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ files })
    });
    
    if (!response.ok) {
      let errorMessage = 'Failed to validate consistency';
      try {
        const error = await response.json();
        errorMessage = error.error || error.message || errorMessage;
      } catch (e) {
        errorMessage = `Server error: ${response.status} ${response.statusText}`;
      }
      throw new Error(errorMessage);
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Generate all files at once
 * @param {string} input - Story input
 * @param {string} clientId - Optional client ID for progress tracking
 */
export async function generateAll(input, clientId = null) {
  try {
    const response = await fetch(`${API_BASE}/generate/all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ input, clientId })
    });
    
    if (!response.ok) {
      let errorMessage = 'Failed to generate files';
      try {
        const error = await response.json();
        errorMessage = error.error || error.message || errorMessage;
      } catch (e) {
        errorMessage = `Server error: ${response.status} ${response.statusText}`;
      }
      throw new Error(errorMessage);
    }
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text();
      throw new Error(`Invalid response format. Expected JSON, got: ${contentType}. Response: ${text.substring(0, 100)}`);
    }
    
    try {
      return await response.json();
    } catch (e) {
      const text = await response.text();
      throw new Error(`Failed to parse JSON response: ${e.message}. Response: ${text.substring(0, 200)}`);
    }
  } catch (error) {
    // Handle network errors (failed to fetch)
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Save a file
 */
export async function saveFile(filename, content) {
  // #region agent log
  const sessionId = 'debug-session';
  const runId = 'run1';
  fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:100',message:'saveFile entry',data:{filename,contentLength:content?.length},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
  // #endregion
  
  try {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:104',message:'Before fetch call',data:{filename},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    const response = await fetch(`${API_BASE}/files/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ filename, content })
    });
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:115',message:'After fetch call',data:{filename,status:response.status,statusText:response.statusText,ok:response.ok},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    if (!response.ok) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:118',message:'Response not ok',data:{filename,status:response.status,statusText:response.statusText},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:124',message:'Failed to parse error response',data:{filename,status:response.status},timestamp:Date.now(),sessionId,runId,hypothesisId:'E'})}).catch(()=>{});
        // #endregion
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }
      
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:129',message:'Error response parsed',data:{filename,error:errorData.error,message:errorData.message},timestamp:Date.now(),sessionId,runId,hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      
      throw new Error(errorData.error || 'Failed to save file');
    }
    
    const result = await response.json();
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:137',message:'saveFile success',data:{filename,resultSuccess:result.success},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    return result;
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api.js:141',message:'saveFile error caught',data:{filename,error:error.message,errorType:error.constructor.name},timestamp:Date.now(),sessionId,runId,hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    throw error;
  }
}

/**
 * List all files
 */
export async function listFiles() {
  const response = await fetch(`${API_BASE}/files`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to list files');
  }
  
  return response.json();
}

/**
 * Read a file
 */
export async function readFile(filename) {
  const response = await fetch(`${API_BASE}/files/${filename}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to read file');
  }
  
  return response.json();
}

/**
 * Clear all story files
 */
export async function clearAllFiles() {
  const response = await fetch(`${API_BASE}/files/clear`, {
    method: 'DELETE'
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to clear files');
  }
  
  return response.json();
}

/**
 * Validate story files for consistency
 * @param {Object} files - Optional object with fileType as key and content as value
 * @returns {Promise<Object>} - Validation results
 */
export async function validateStory(files = null) {
  try {
    const response = await fetch(`${API_BASE}/validation/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ files: files || {} })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to validate story');
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Get validation summary
 * @returns {Promise<Object>} - Validation summary
 */
export async function getValidationSummary() {
  try {
    const response = await fetch(`${API_BASE}/validation/summary`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to get validation summary');
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Export story files
 * @param {string} format - Export format ('zip' or 'pdf')
 * @param {Object} files - Optional object with fileType as key and content as value
 */
export async function exportStory(format, files = null) {
  try {
    const url = files && Object.keys(files).length > 0
      ? `${API_BASE}/export/${format}`
      : `${API_BASE}/export/${format}`;
    
    const options = {
      method: files && Object.keys(files).length > 0 ? 'POST' : 'GET',
      headers: files && Object.keys(files).length > 0
        ? { 'Content-Type': 'application/json' }
        : {}
    };

    if (files && Object.keys(files).length > 0) {
      options.body = JSON.stringify({ files });
    }

    const response = await fetch(url, options);
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Export failed' }));
      throw new Error(error.error || 'Failed to export story');
    }

    // Get filename from Content-Disposition header or use default
    const contentDisposition = response.headers.get('Content-Disposition');
    let filename = `story-export.${format}`;
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
      if (filenameMatch) {
        filename = filenameMatch[1];
      }
    }

    // Download the file
    const blob = await response.blob();
    const url_blob = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url_blob;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url_blob);
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(`Cannot connect to backend server. Make sure it's running on port 3001. Error: ${error.message}`);
    }
    throw error;
  }
}


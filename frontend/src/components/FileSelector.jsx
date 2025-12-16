import React from 'react';

const FILE_TYPES = [
  { value: 'idea', label: 'Idea' },
  { value: 'characters', label: 'Characters' },
  { value: 'world', label: 'World & Setting' },
  { value: 'beats', label: 'Story Beats' },
  { value: 'scenes', label: 'Scenes' },
  { value: 'onesheet', label: 'OneSheet' },
  { value: 'dialogue', label: 'Dialogue' },
  { value: 'screenplay', label: 'Screenplay' }
];

export function FileSelector({ selectedFile, onFileChange, disabled }) {
  return (
    <div className="file-selector">
      <label htmlFor="file-select">Select File Type:</label>
      <select
        id="file-select"
        value={selectedFile}
        onChange={(e) => onFileChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">-- Choose a file type --</option>
        {FILE_TYPES.map(file => (
          <option key={file.value} value={file.value}>
            {file.label}
          </option>
        ))}
      </select>
    </div>
  );
}


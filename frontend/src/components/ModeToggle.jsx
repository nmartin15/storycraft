import React from 'react';

export function ModeToggle({ mode, onModeChange }) {
  return (
    <div className="mode-toggle">
      <label className={mode === 'step-by-step' ? 'active' : ''}>
        <input
          type="radio"
          name="mode"
          value="step-by-step"
          checked={mode === 'step-by-step'}
          onChange={(e) => onModeChange(e.target.value)}
        />
        Step-by-Step
      </label>
      <label className={mode === 'quick-start' ? 'active' : ''}>
        <input
          type="radio"
          name="mode"
          value="quick-start"
          checked={mode === 'quick-start'}
          onChange={(e) => onModeChange(e.target.value)}
        />
        Quick Start
      </label>
    </div>
  );
}


import React from 'react';

const CONFLICT_REMINDERS = {
  'idea': 'Remember to include what force opposes your protagonist from the very beginning.',
  'characters': 'Include who blocks each character, how they clash, and what the stakes are.',
  'world': 'Describe how the world itself creates pressure, conflict, or obstacles for characters.',
  'beats': 'Identify what tension launches, escalates, and resolves the story in each act.',
  'scenes': 'Specify what conflict or obstacle prevents characters from getting what they want.',
  'dialogue': 'Identify what tension is revealed or escalated in each dialogue exchange.',
  'screenplay': 'Explicitly state what clash or conflict occurs in each scene.'
};

export function InputBox({ value, onChange, fileType, mode }) {
  const reminder = fileType ? CONFLICT_REMINDERS[fileType] : 'Remember to include conflict elements in your story input.';
  
  // Enhanced placeholder text for Quick Start mode
  const quickStartPlaceholder = `Example: "A reckless college student accidentally discovers a time portal in his fraternity basement and travels back to 1985, where he encounters his parents as college students. He must prevent them from meeting to avoid erasing his own existence, but the more he tries to change the past, the more he realizes he might be the reason they met in the first place."

Include:
• Your story concept or logline
• Main characters and their relationships
• Setting/world details
• Key conflicts or obstacles
• Any specific plot points or scenes you have in mind

The more detail you provide, the better the AI can generate a complete, nuanced story.`;
  
  const stepByStepPlaceholder = fileType 
    ? `Enter specific details about ${fileType}...`
    : `Enter your story information...`;
  
  return (
    <div className="input-box">
      <label htmlFor="story-input">
        {mode === 'quick-start' 
          ? 'Enter your story idea, characters, world, and other details:'
          : `Enter your ${fileType || 'story'} information:`}
      </label>
      {mode === 'quick-start' && (
        <div className="input-guidance">
          <p><strong>💡 What to include:</strong></p>
          <ul>
            <li><strong>Story concept:</strong> Your core idea, logline, or premise</li>
            <li><strong>Characters:</strong> Main characters, their roles, relationships, and motivations</li>
            <li><strong>Setting/World:</strong> Time period, location, rules, or unique elements</li>
            <li><strong>Conflict:</strong> What opposes your protagonist? What are the stakes?</li>
            <li><strong>Plot points:</strong> Any key scenes, beats, or story moments you have in mind</li>
          </ul>
          <p className="guidance-note">The more detail you provide, the richer and more complete your generated story will be.</p>
        </div>
      )}
      <textarea
        id="story-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={mode === 'quick-start' ? quickStartPlaceholder : stepByStepPlaceholder}
        rows={mode === 'quick-start' ? 12 : 10}
      />
      <div className="conflict-reminder">
        <strong>Conflict Reminder:</strong> {reminder}
      </div>
    </div>
  );
}


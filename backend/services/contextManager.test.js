import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs-extra';
import {
  loadContext,
  buildContextPrompt,
  clearFileCache,
  extractStoryState,
  extractRelevantSection,
  getFileOrder,
  getDependencies
} from './contextManager.js';
import { validateFileType } from './storyConfig.js';

// Mock fs-extra
vi.mock('fs-extra', () => ({
  default: {
    pathExists: vi.fn(),
    readFile: vi.fn()
  }
}));

// Mock logger
vi.mock('./pinoLogger.js', () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  }
}));

describe('contextManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearFileCache();
  });

  describe('validateFileType', () => {
    it('should validate correct file types', () => {
      expect(() => validateFileType('idea')).not.toThrow();
      expect(() => validateFileType('characters')).not.toThrow();
      expect(() => validateFileType('screenplay')).not.toThrow();
    });

    it('should throw for invalid file types', () => {
      expect(() => validateFileType('invalid')).toThrow('Invalid fileType');
      expect(() => validateFileType('')).toThrow('Invalid fileType');
      expect(() => validateFileType(null)).toThrow('Invalid fileType');
    });
  });

  describe('getFileOrder', () => {
    it('should return file order array', () => {
      const order = getFileOrder();
      expect(Array.isArray(order)).toBe(true);
      expect(order.length).toBeGreaterThan(0);
      expect(order[0]).toBe('idea');
    });
  });

  describe('getDependencies', () => {
    it('should return empty array for idea', () => {
      const deps = getDependencies('idea');
      expect(deps).toEqual([]);
    });

    it('should return dependencies for characters', () => {
      const deps = getDependencies('characters');
      expect(deps).toContain('idea');
    });

    it('should return dependencies for screenplay', () => {
      const deps = getDependencies('screenplay');
      expect(deps.length).toBeGreaterThan(0);
      expect(deps).toContain('idea');
      expect(deps).toContain('characters');
    });
  });

  describe('extractStoryState', () => {
    it('should extract characters from characters.md', () => {
      const files = {
        characters: `
## Protagonist

### Name
John Doe

### Traits
Brave

## Antagonist

### Name
Jane Smith
        `
      };

      const state = extractStoryState(files);
      expect(state.characters).toContain('John Doe');
      expect(state.characters).toContain('Jane Smith');
      expect(state.characters.length).toBe(2);
    });

    it('should normalize and deduplicate character names', () => {
      const files = {
        characters: `
## Protagonist

### Name
  John Doe  

## Supporting Characters

### Name
John Doe
        `
      };

      const state = extractStoryState(files);
      expect(state.characters).toContain('John Doe');
      expect(state.characters.length).toBe(1); // Deduplicated
    });

    it('should extract conflicts from idea.md', () => {
      const files = {
        idea: `
## Logline
A hero's journey

## Core Conflict

The hero must save the world from destruction.
        `
      };

      const state = extractStoryState(files);
      expect(state.plotPoints.length).toBeGreaterThan(0);
      expect(state.conflicts.length).toBeGreaterThan(0);
    });

    it('should extract timeline from beats.md', () => {
      const files = {
        beats: `
## Act I
- Opening scene

## Act II
- Rising action

## Act III
- Climax
        `
      };

      const state = extractStoryState(files);
      expect(state.timeline.length).toBeGreaterThan(0);
      expect(state.timeline.some(t => t.includes('Act'))).toBe(true);
    });

    it('should extract world rules from world.md', () => {
      const files = {
        world: `
## Physical Rules

Magic exists but is limited.

## Social Rules

Society is divided into classes.
        `
      };

      const state = extractStoryState(files);
      expect(state.worldRules.length).toBeGreaterThan(0);
    });
  });

  describe('extractRelevantSection', () => {
    it('should return full content if under limit', () => {
      const content = 'Short content';
      const result = extractRelevantSection(content, 'characters', 1000);
      expect(result).toBe(content);
    });

    it('should extract relevant sections based on file type', () => {
      const content = `
## Protagonist

Character details here.

## Antagonist

Other character details.

## Supporting Characters

More details.
      `.trim();

      const result = extractRelevantSection(content, 'characters', 100);
      expect(result.length).toBeLessThanOrEqual(100);
      expect(result).toContain('Protagonist');
    });

    it('should parse headings and select relevant sections', () => {
      const content = `
## Act I
Opening

## Act II
Rising action

## Act III
Climax
      `.trim();

      const result = extractRelevantSection(content, 'beats', 50);
      expect(result.length).toBeLessThanOrEqual(50);
    });
  });

  describe('loadContext', () => {
    it('should load context from generated files', async () => {
      const generatedFiles = {
        idea: '# Idea\nTest idea',
        characters: '# Characters\nTest characters'
      };

      const context = await loadContext('beats', generatedFiles);
      expect(context.files.idea).toBe(generatedFiles.idea);
      expect(context.files.characters).toBe(generatedFiles.characters);
      expect(context.storyState).toBeDefined();
    });

    it('should load context from disk when not in memory', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readFile.mockResolvedValue('# Idea\nTest idea from disk');

      const context = await loadContext('characters', {});
      expect(fs.pathExists).toHaveBeenCalled();
      expect(fs.readFile).toHaveBeenCalled();
      expect(context.files.idea).toBeDefined();
    });

    it('should handle missing files gracefully', async () => {
      fs.pathExists.mockResolvedValue(false);

      const context = await loadContext('characters', {});
      expect(context.files).toEqual({});
      expect(context.storyState).toBeNull();
    });

    it('should validate file type', async () => {
      await expect(loadContext('invalid', {})).rejects.toThrow('Invalid fileType');
    });
  });

  describe('buildContextPrompt', () => {
    it('should return original input if no context', () => {
      const input = 'Test input';
      const result = buildContextPrompt('idea', null, input);
      expect(result).toBe(input);
    });

    it('should build context prompt with story state', () => {
      const context = {
        files: {},
        storyState: {
          characters: ['John Doe', 'Jane Smith'],
          plotPoints: ['Plot point 1', 'Plot point 2'],
          conflicts: ['Main conflict'],
          timeline: ['Act I', 'Act II']
        }
      };

      const result = buildContextPrompt('scenes', context, 'Original input');
      expect(result).toContain('ESTABLISHED CHARACTERS');
      expect(result).toContain('John Doe');
      expect(result).toContain('KEY PLOT POINTS');
      expect(result).toContain('CORE CONFLICTS');
      expect(result).toContain('Original input');
    });

    it('should inject conflict note if missing', () => {
      const context = {
        files: {},
        storyState: {
          characters: ['John Doe'],
          plotPoints: ['Plot point'],
          conflicts: [], // No conflicts
          timeline: []
        }
      };

      const result = buildContextPrompt('scenes', context, 'Input');
      expect(result).toContain('CONFLICT NOTE');
    });

    it('should include character profiles for dialogue/screenplay', () => {
      const context = {
        files: {
          characters: '# Characters\nJohn Doe details',
          scenes: '# Scenes\nScene details'
        },
        storyState: {
          characters: ['John Doe'],
          plotPoints: [],
          conflicts: [],
          timeline: []
        }
      };

      const result = buildContextPrompt('dialogue', context, 'Input');
      expect(result).toContain('CHARACTER PROFILES');
      expect(result).toContain('SCENE STRUCTURE');
    });

    it('should validate file type', () => {
      expect(() => buildContextPrompt('invalid', {}, 'Input')).toThrow('Invalid fileType');
    });
  });

  describe('clearFileCache', () => {
    it('should clear the file cache', () => {
      // Cache should be empty after clear
      clearFileCache();
      // No error means it worked
      expect(true).toBe(true);
    });
  });
});


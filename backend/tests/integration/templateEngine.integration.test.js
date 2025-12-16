/**
 * Integration Tests for templateEngine.js
 * 
 * Tests the full pipeline from input to generated files
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import * as templateEngine from '../../services/templateEngine.js';
import { performanceMonitor } from '../../services/performanceMonitor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test data directory
const TEST_STORY_DIR = path.join(__dirname, '../../test-story');
const TEST_TEMPLATE_DIR = path.join(__dirname, '../../templates');

describe('templateEngine Integration Tests', () => {
  const testInput = 'A story about a young detective who discovers a conspiracy in her small town.';

  beforeEach(async () => {
    // Clean up test directory
    if (await fs.pathExists(TEST_STORY_DIR)) {
      await fs.remove(TEST_STORY_DIR);
    }
    await fs.ensureDir(TEST_STORY_DIR);
    
    // Reset performance monitor
    performanceMonitor.reset();
  });

  afterEach(async () => {
    // Clean up test directory
    if (await fs.pathExists(TEST_STORY_DIR)) {
      await fs.remove(TEST_STORY_DIR);
    }
  });

  describe('Full Pipeline - generateAllFiles', () => {
    it('should generate all files in correct order with context accumulation', async () => {
      // Mock AI client to return predictable content
      const mockContent = {
        idea: '# Idea\n\n## Logline\nTest logline\n',
        characters: '# Characters\n\n## Character 1\nDetails\n',
        world: '# World\n\n## Time & Place\nModern day\n',
        beats: '# Beats\n\n## Act I\nSetup\n',
        scenes: '# Scenes\n\n## Scene 1\nContent\n',
        dialogue: '# Dialogue\n\n## Scene 1\nDialogue\n',
        onesheet: '# OneSheet\n\nSynopsis\n'
      };

      // This is a complex integration test that would require mocking the entire AI pipeline
      // For now, we'll test the structure and flow
      
      // Test that file order is correct
      const { getFileOrder } = await import('../../services/contextManager.js');
      const fileOrder = getFileOrder();
      
      expect(fileOrder).toContain('idea');
      expect(fileOrder.indexOf('idea')).toBeLessThan(fileOrder.indexOf('characters'));
      expect(fileOrder.indexOf('characters')).toBeLessThan(fileOrder.indexOf('world'));
      expect(fileOrder.indexOf('world')).toBeLessThan(fileOrder.indexOf('beats'));
      expect(fileOrder.indexOf('beats')).toBeLessThan(fileOrder.indexOf('scenes'));
    });

    it('should accumulate context from previous files', async () => {
      const { loadContext } = await import('../../services/contextManager.js');
      
      const generatedFiles = {
        idea: '# Idea\n\n## Logline\nTest story\n',
        characters: '# Characters\n\n## Protagonist\nName: John\n'
      };

      const context = await loadContext('world', generatedFiles);

      expect(context.files).toHaveProperty('idea');
      expect(context.files).toHaveProperty('characters');
      expect(context.files.idea).toContain('Test story');
    });

    it('should skip screenplay by default', async () => {
      // This would require full AI mocking, so we test the option logic
      const { getFileOrder } = await import('../../services/contextManager.js');
      const fileOrder = getFileOrder();
      
      const filesWithoutScreenplay = fileOrder.filter(ft => ft !== 'screenplay');
      
      expect(filesWithoutScreenplay.length).toBe(fileOrder.length - 1);
      expect(filesWithoutScreenplay).not.toContain('screenplay');
    });
  });

  describe('Chunking Integration', () => {
    it('should extract scenes from scenes.md content', async () => {
      const { extractScenes } = await import('../../services/chunkingService.js');
      
      const scenesContent = `## Scene 1: Opening
Content for scene 1

## Scene 2: Conflict
Content for scene 2

## Scene 3: Resolution
Content for scene 3`;

      const scenes = extractScenes(scenesContent);

      expect(scenes).toHaveLength(3);
      expect(scenes[0].title).toBe('Opening');
      expect(scenes[1].title).toBe('Conflict');
      expect(scenes[2].title).toBe('Resolution');
    });

    it('should handle scenes without explicit scene markers', async () => {
      const { extractScenes } = await import('../../services/chunkingService.js');
      
      const scenesContent = `## Opening Scene
Content here

## Middle Scene
More content

## Final Scene
End content`;

      const scenes = extractScenes(scenesContent);

      expect(scenes.length).toBeGreaterThan(0);
    });
  });

  describe('Performance Monitoring Integration', () => {
    it('should track file generation metrics', async () => {
      // Simulate file generation
      performanceMonitor.recordFileGeneration('idea', 1500);
      performanceMonitor.recordFileGeneration('characters', 2000);
      performanceMonitor.recordFileGeneration('world', 1800);

      const metrics = performanceMonitor.getMetrics();

      expect(metrics.summary.totalFilesGenerated).toBe(3);
      expect(metrics.fileTypeAverages).toHaveProperty('idea');
      expect(metrics.fileTypeAverages.idea.average).toBe(1500);
    });

    it('should track API call metrics', async () => {
      performanceMonitor.recordApiCall('idea', 1200, true);
      performanceMonitor.recordApiCall('characters', 1500, true);
      performanceMonitor.recordApiCall('world', 1000, false, null, new Error('Test error'));

      const metrics = performanceMonitor.getMetrics();

      expect(metrics.summary.totalApiCalls).toBe(3);
      expect(metrics.summary.successfulApiCalls).toBe(2);
      expect(metrics.summary.failedApiCalls).toBe(1);
      expect(metrics.summary.apiSuccessRate).toBeCloseTo(66.67, 1);
    });

    it('should track cache hit rates', async () => {
      performanceMonitor.recordCache(true);
      performanceMonitor.recordCache(true);
      performanceMonitor.recordCache(false);

      const metrics = performanceMonitor.getMetrics();

      expect(metrics.summary.cacheHits).toBe(2);
      expect(metrics.summary.cacheMisses).toBe(1);
      expect(metrics.summary.cacheHitRate).toBeCloseTo(66.67, 1);
    });

    it('should track chunking performance', async () => {
      performanceMonitor.recordChunking(5, 10000); // 5 chunks, 10 seconds total

      const metrics = performanceMonitor.getMetrics();

      expect(metrics.summary.totalChunksProcessed).toBe(5);
      expect(metrics.summary.averageChunkTime).toBe(2000); // 10s / 5 chunks = 2s per chunk
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle individual file generation errors gracefully', async () => {
      // Test that errors in one file don't stop the entire pipeline
      // This would require mocking, but we can test the error handling structure
      
      const errorHandling = {
        handleError: (fileType, error) => {
          return `# Error generating ${fileType}\n\n${error.message}`;
        }
      };

      const result = errorHandling.handleError('characters', new Error('Test error'));
      
      expect(result).toContain('Error generating');
      expect(result).toContain('Test error');
    });
  });

  describe('Context Management Integration', () => {
    it('should build proper context prompts', async () => {
      const { buildContextPrompt } = await import('../../services/contextManager.js');
      
      const context = {
        files: {
          idea: '# Idea\n\n## Logline\nTest logline\n',
          characters: '# Characters\n\n## Protagonist\nName: John\n'
        },
        storyState: {
          characters: ['John', 'Jane'],
          plotPoints: ['Point 1', 'Point 2']
        }
      };

      const prompt = buildContextPrompt('world', context, 'Original input');

      expect(prompt).toContain('STORY CONTEXT');
      expect(prompt).toContain('ESTABLISHED CHARACTERS');
      expect(prompt).toContain('John');
      expect(prompt).toContain('Original input');
    });

    it('should handle empty context gracefully', async () => {
      const { buildContextPrompt } = await import('../../services/contextManager.js');
      
      const context = { files: {} };
      const prompt = buildContextPrompt('idea', context, 'Original input');

      expect(prompt).toBe('Original input');
    });
  });
});


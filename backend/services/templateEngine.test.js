/**
 * Unit Tests for templateEngine.js
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import * as templateEngine from './templateEngine.js';
import * as aiClient from './aiClient.js';
import * as promptEngine from './promptEngine.js';
import * as schemaValidator from './schemaValidator.js';
import * as conflictEnforcer from './conflictEnforcer.js';
import * as contextManager from './contextManager.js';
import * as chunkingService from './chunkingService.js';
import * as progressTracker from './progressTracker.js';
import config from './config.js';
import logger from './logger.js';
import { performanceMonitor } from './performanceMonitor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mock dependencies
vi.mock('./aiClient.js');
vi.mock('./promptEngine.js');
vi.mock('./schemaValidator.js');
vi.mock('./conflictEnforcer.js');
vi.mock('./contextManager.js');
vi.mock('./chunkingService.js');
vi.mock('./progressTracker.js');
vi.mock('./config.js');
vi.mock('./logger.js');
vi.mock('./performanceMonitor.js', () => ({
  performanceMonitor: {
    startOperation: vi.fn(),
    endOperation: vi.fn(),
    recordApiCall: vi.fn(),
    recordCache: vi.fn(),
    recordFileGeneration: vi.fn(),
    recordChunking: vi.fn()
  }
}));

describe('templateEngine', () => {
  const mockTemplate = '# Template\n\n## Section 1\n\n## Section 2\n';
  const mockTemplatePath = path.join(__dirname, '../templates/idea.md.template');
  const testFileType = 'idea';
  const testInput = 'A story about a hero';

  beforeEach(() => {
    vi.clearAllMocks();
    performanceMonitor.reset();
    
    // Reset template cache
    if (templateEngine.templateCache) {
      templateEngine.templateCache.clear();
    }
  });

  describe('loadTemplate', () => {
    it('should load template from disk when not cached', async () => {
      vi.spyOn(fs, 'readFile').mockResolvedValue(mockTemplate);
      vi.spyOn(config, 'cache').mockReturnValue({ enabled: true, maxSize: 10 });

      const template = await templateEngine.loadTemplate(testFileType);

      expect(template).toBe(mockTemplate);
      expect(fs.readFile).toHaveBeenCalledWith(
        expect.stringContaining(`${testFileType}.md.template`),
        'utf-8'
      );
    });

    it('should return cached template when available', async () => {
      vi.spyOn(fs, 'readFile').mockResolvedValue(mockTemplate);
      vi.spyOn(config, 'cache').mockReturnValue({ enabled: true, maxSize: 10 });

      // First call - should load from disk
      await templateEngine.loadTemplate(testFileType);
      
      // Second call - should use cache
      const template = await templateEngine.loadTemplate(testFileType);

      expect(template).toBe(mockTemplate);
      expect(fs.readFile).toHaveBeenCalledTimes(1);
      expect(performanceMonitor.recordCache).toHaveBeenCalledWith(true);
    });

    it('should handle cache size limit by evicting oldest entries', async () => {
      vi.spyOn(fs, 'readFile').mockResolvedValue(mockTemplate);
      vi.spyOn(config, 'cache').mockReturnValue({ enabled: true, maxSize: 2 });

      // Load 3 templates to exceed cache size
      await templateEngine.loadTemplate('idea');
      await templateEngine.loadTemplate('characters');
      await templateEngine.loadTemplate('world');

      // First template should be evicted
      await templateEngine.loadTemplate('idea');
      
      // Should have called readFile 4 times (3 initial + 1 after eviction)
      expect(fs.readFile).toHaveBeenCalledTimes(4);
    });

    it('should throw error when template file does not exist', async () => {
      const error = new Error('File not found');
      error.code = 'ENOENT';
      vi.spyOn(fs, 'readFile').mockRejectedValue(error);

      await expect(templateEngine.loadTemplate('nonexistent')).rejects.toThrow();
    });

    it('should not cache when caching is disabled', async () => {
      vi.spyOn(fs, 'readFile').mockResolvedValue(mockTemplate);
      vi.spyOn(config, 'cache').mockReturnValue({ enabled: false, maxSize: 10 });

      await templateEngine.loadTemplate(testFileType);
      await templateEngine.loadTemplate(testFileType);

      // Should read from disk twice
      expect(fs.readFile).toHaveBeenCalledTimes(2);
    });
  });

  describe('generateMarkdown', () => {
    const mockGeneratedContent = '# Generated Content\n\n## Section 1\nContent here\n';
    const mockEnforcedContent = '# Generated Content\n\n## Section 1\nContent here\n## Core Conflict\nConflict here\n';

    beforeEach(() => {
      vi.spyOn(templateEngine, 'loadTemplate').mockResolvedValue(mockTemplate);
      vi.spyOn(promptEngine, 'generatePrompt').mockResolvedValue('Mock prompt');
      vi.spyOn(aiClient, 'generateWithAI').mockResolvedValue(mockGeneratedContent);
      vi.spyOn(schemaValidator, 'validateContent').mockReturnValue({ valid: true, missing: [] });
      vi.spyOn(conflictEnforcer, 'conflictEnforcer').mockResolvedValue(mockEnforcedContent);
      vi.spyOn(aiClient, 'getSystemPrompt').mockReturnValue('System prompt');
    });

    it('should generate markdown content successfully', async () => {
      const result = await templateEngine.generateMarkdown(testFileType, testInput);

      expect(result).toBe(mockEnforcedContent);
      expect(templateEngine.loadTemplate).toHaveBeenCalledWith(testFileType);
      expect(promptEngine.generatePrompt).toHaveBeenCalledWith(
        testFileType,
        testInput,
        mockTemplate,
        false,
        null
      );
      expect(aiClient.generateWithAI).toHaveBeenCalled();
      expect(conflictEnforcer.conflictEnforcer).toHaveBeenCalled();
    });

    it('should handle regeneration flag', async () => {
      await templateEngine.generateMarkdown(testFileType, testInput, true);

      expect(promptEngine.generatePrompt).toHaveBeenCalledWith(
        testFileType,
        testInput,
        mockTemplate,
        true,
        null
      );
    });

    it('should pass context to prompt generation', async () => {
      const context = { files: { idea: 'Previous content' } };
      
      await templateEngine.generateMarkdown(testFileType, testInput, false, context);

      expect(promptEngine.generatePrompt).toHaveBeenCalledWith(
        testFileType,
        testInput,
        mockTemplate,
        false,
        context
      );
    });

    it('should validate content after generation', async () => {
      await templateEngine.generateMarkdown(testFileType, testInput);

      expect(schemaValidator.validateContent).toHaveBeenCalledWith(
        testFileType,
        mockGeneratedContent
      );
    });

    it('should enforce conflict field after generation', async () => {
      await templateEngine.generateMarkdown(testFileType, testInput);

      expect(conflictEnforcer.conflictEnforcer).toHaveBeenCalledWith(
        testFileType,
        mockGeneratedContent,
        mockTemplate
      );
    });

    it('should handle validation warnings gracefully', async () => {
      vi.spyOn(schemaValidator, 'validateContent').mockReturnValue({
        valid: false,
        missing: ['Section 1']
      });

      const result = await templateEngine.generateMarkdown(testFileType, testInput);

      // Should still return content even with validation warnings
      expect(result).toBe(mockEnforcedContent);
    });

    it('should handle API key errors by returning helpful message', async () => {
      const apiKeyError = new Error('AI_API_KEY_REQUIRED: Please configure your API key');
      vi.spyOn(aiClient, 'generateWithAI').mockRejectedValue(apiKeyError);

      const result = await templateEngine.generateMarkdown(testFileType, testInput);

      expect(result).toContain('API key');
      expect(result).not.toContain('AI_API_KEY_REQUIRED:');
    });

    it('should throw other errors', async () => {
      const error = new Error('Network error');
      vi.spyOn(aiClient, 'generateWithAI').mockRejectedValue(error);

      await expect(templateEngine.generateMarkdown(testFileType, testInput)).rejects.toThrow('Network error');
    });

    it('should record performance metrics', async () => {
      await templateEngine.generateMarkdown(testFileType, testInput);

      expect(performanceMonitor.startOperation).toHaveBeenCalled();
      expect(performanceMonitor.endOperation).toHaveBeenCalled();
      expect(performanceMonitor.recordFileGeneration).toHaveBeenCalledWith(
        testFileType,
        expect.any(Number)
      );
    });
  });

  describe('generateAllFiles', () => {
    const mockResults = {
      idea: '# Idea\n',
      characters: '# Characters\n',
      world: '# World\n'
    };

    beforeEach(() => {
      vi.spyOn(templateEngine, 'generateMarkdown').mockImplementation(async (fileType) => {
        return mockResults[fileType] || `# ${fileType}\n`;
      });
      vi.spyOn(contextManager, 'getFileOrder').mockReturnValue(['idea', 'characters', 'world']);
      vi.spyOn(contextManager, 'loadContext').mockResolvedValue({ files: {} });
      vi.spyOn(progressTracker, 'progressTracker').mockReturnValue({
        sendFileProgress: vi.fn(),
        sendComplete: vi.fn(),
        sendError: vi.fn()
      });
      vi.spyOn(config, 'delays').mockReturnValue({
        apiDelay: 100,
        sceneDelay: 50
      });
    });

    it('should generate all files sequentially', async () => {
      const results = await templateEngine.generateAllFiles(testInput);

      expect(Object.keys(results)).toContain('idea');
      expect(Object.keys(results)).toContain('characters');
      expect(Object.keys(results)).toContain('world');
      expect(templateEngine.generateMarkdown).toHaveBeenCalledTimes(3);
    });

    it('should pass context from previous files', async () => {
      await templateEngine.generateAllFiles(testInput);

      // Second file should have context from first file
      expect(contextManager.loadContext).toHaveBeenCalledWith('characters', expect.objectContaining({
        idea: expect.any(String)
      }));
    });

    it('should send progress updates when clientId is provided', async () => {
      const clientId = 'test-client-123';
      const mockProgressTracker = {
        sendFileProgress: vi.fn(),
        sendComplete: vi.fn()
      };
      vi.spyOn(progressTracker, 'progressTracker', 'get').mockReturnValue(mockProgressTracker);

      await templateEngine.generateAllFiles(testInput, clientId);

      expect(mockProgressTracker.sendFileProgress).toHaveBeenCalled();
      expect(mockProgressTracker.sendComplete).toHaveBeenCalled();
    });

    it('should use chunking for screenplay when scenes are available', async () => {
      const scenesContent = '## Scene 1\nContent\n## Scene 2\nContent';
      const mockScenes = [{ number: 1, title: 'Scene 1', content: 'Content' }];
      
      vi.spyOn(chunkingService, 'extractScenes').mockReturnValue(mockScenes);
      vi.spyOn(chunkingService, 'generateChunkedContent').mockResolvedValue('# Screenplay\n');
      vi.spyOn(contextManager, 'getFileOrder').mockReturnValue(['idea', 'scenes', 'screenplay']);

      const results = {
        idea: '# Idea\n',
        scenes: scenesContent
      };

      // Mock loadContext to return scenes
      vi.spyOn(contextManager, 'loadContext').mockImplementation(async (fileType, generatedFiles) => {
        return { files: generatedFiles };
      });

      // We need to mock the internal call to generateChunkedContent
      // This is a complex integration, so we'll test the chunking path separately
      const screenplayResults = await templateEngine.generateAllFiles(testInput);
      
      // Should have attempted to use chunking
      expect(chunkingService.extractScenes).toHaveBeenCalled();
    });

    it('should skip screenplay by default', async () => {
      vi.spyOn(contextManager, 'getFileOrder').mockReturnValue([
        'idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'
      ]);

      const results = await templateEngine.generateAllFiles(testInput);

      expect(results.screenplay).toBeUndefined();
    });

    it('should include screenplay when option is set', async () => {
      vi.spyOn(contextManager, 'getFileOrder').mockReturnValue([
        'idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay'
      ]);

      const results = await templateEngine.generateAllFiles(testInput, null, { includeScreenplay: true });

      expect(results.screenplay).toBeDefined();
    });

    it('should handle errors for individual files gracefully', async () => {
      vi.spyOn(templateEngine, 'generateMarkdown')
        .mockImplementation(async (fileType) => {
          if (fileType === 'characters') {
            throw new Error('Generation failed');
          }
          return `# ${fileType}\n`;
        });

      const results = await templateEngine.generateAllFiles(testInput);

      expect(results.idea).toBeDefined();
      expect(results.characters).toContain('Error generating');
      expect(results.world).toBeDefined();
    });

    it('should add delays between API calls', async () => {
      const startTime = Date.now();
      await templateEngine.generateAllFiles(testInput);
      const duration = Date.now() - startTime;

      // Should have delays between files (at least 200ms for 2 delays)
      expect(duration).toBeGreaterThan(100);
    });

    it('should record performance metrics for each file', async () => {
      await templateEngine.generateAllFiles(testInput);

      expect(performanceMonitor.recordFileGeneration).toHaveBeenCalledTimes(3);
    });
  });
});


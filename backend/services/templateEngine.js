import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './logger.js';
import config from './config.js';
import { generatePrompt } from './promptEngine.js';
import { generateWithAI, getSystemPrompt } from './aiClient.js';
import { validateContent } from './schemaValidator.js';
import { performanceMonitor } from './performanceMonitor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEMPLATE_DIR = path.join(__dirname, '../templates');

// Template cache (in-memory)
const templateCache = new Map();

// Conflict field mappings for each file type
const CONFLICT_FIELDS = {
  'idea': 'Core Conflict',
  'characters': 'Conflict Hooks',
  'world': 'Systemic Conflicts',
  'beats': 'Conflict Driver',
  'scenes': 'Conflict/Obstacle',
  'onesheet': 'Central Conflict',
  'dialogue': 'Conflict Beat',
  'screenplay': 'Conflict Beat'
};

/**
 * Load template for a given file type (with caching)
 */
export async function loadTemplate(fileType) {
  logger.entry('loadTemplate', { fileType });
  
  // Check cache first
  if (config.cache.enabled && templateCache.has(fileType)) {
    logger.debug('loadTemplate', 'Template cache hit', { fileType });
    performanceMonitor.recordCache(true);
    return templateCache.get(fileType);
  }
  
  performanceMonitor.recordCache(false);
  
  const templatePath = path.join(TEMPLATE_DIR, `${fileType}.md.template`);
  logger.debug('loadTemplate', 'Loading template from disk', { fileType, templatePath });
  
  try {
    const template = await fs.readFile(templatePath, 'utf-8');
    
    // Cache the template
    if (config.cache.enabled) {
      // Simple LRU: if cache is too large, clear oldest entries
      if (templateCache.size >= config.cache.maxSize) {
        const firstKey = templateCache.keys().next().value;
        templateCache.delete(firstKey);
      }
      templateCache.set(fileType, template);
    }
    
    logger.info('loadTemplate', 'Template loaded successfully', { 
      fileType, 
      templateLength: template.length,
      cached: config.cache.enabled
    });
    
    return template;
  } catch (error) {
    logger.error('loadTemplate', 'Template load error', { 
      fileType, 
      error: error.message, 
      code: error.code 
    });
    throw error;
  }
}

// Note: generatePrompt is now imported from promptEngine.js
// All prompt generation logic has been moved to promptEngine.js

/**
 * Generate Markdown content from freeform input using AI
 * @param {string} fileType - Type of file to generate
 * @param {string} input - Original or edited input
 * @param {boolean} isRegeneration - Whether this is a regeneration
 * @param {Object} context - Story context from previous files (optional)
 */
export async function generateMarkdown(fileType, input, isRegeneration = false, context = null) {
  logger.entry('generateMarkdown', { 
    fileType, 
    inputLength: input?.length, 
    isRegeneration, 
    hasContext: !!context 
  });
  
  try {
    const template = await loadTemplate(fileType);
    const prompt = await generatePrompt(fileType, input, template, isRegeneration, context);
    
    logger.debug('generateMarkdown', 'Before generateWithAI call', { 
      fileType, 
      promptLength: prompt?.length 
    });
    
    // Call AI to generate content
    const systemPrompt = getSystemPrompt();
    const generatedContent = await generateWithAI(prompt, systemPrompt, fileType);
    
    logger.info('generateMarkdown', 'After generateWithAI call', { 
      fileType, 
      contentLength: generatedContent?.length,
      hasPlaceholders: generatedContent?.includes('[placeholder]') || generatedContent?.includes('[')
    });
    
    // Validate content structure
    const validation = validateContent(fileType, generatedContent);
    if (!validation.valid && validation.missing.length > 0) {
      logger.warn('generateMarkdown', 'Content missing required sections', {
        fileType,
        missing: validation.missing
      });
      // Continue anyway - conflict enforcer may add missing sections
    }
    
    // Ensure conflict field is present
    const { conflictEnforcer } = await import('./conflictEnforcer.js');
    const enforcedContent = await conflictEnforcer(fileType, generatedContent, template);
    
    // Final validation after conflict enforcement
    const finalValidation = validateContent(fileType, enforcedContent);
    if (!finalValidation.valid) {
      logger.warn('generateMarkdown', 'Content still missing sections after enforcement', {
        fileType,
        missing: finalValidation.missing
      });
    }
    
    logger.exit('generateMarkdown', { 
      fileType, 
      finalLength: enforcedContent?.length,
      validationPassed: finalValidation.valid
    });
    return enforcedContent;
  } catch (error) {
    logger.error('generateMarkdown', 'Error in generateMarkdown', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name,
      isApiKeyError: error.message?.includes('AI_API_KEY_REQUIRED')
    });
    
    // If it's an API key error, return the helpful message as content
    if (error.message && error.message.includes('AI_API_KEY_REQUIRED')) {
      return error.message.replace('AI_API_KEY_REQUIRED: ', '');
    }
    
    throw error;
  }
}

// Note: AI client functions are now in aiClient.js module
// This keeps templateEngine.js focused on orchestration

/**
 * Generate using Anthropic API
 */
/**
 * Generate using Anthropic API
 */
async function generateWithAnthropic(prompt, template, fileType, input) {
  try {
    logger.entry('generateWithAnthropic', {
      fileType,
      promptLength: prompt.length,
      model: config.ai.anthropicModel
    });
    
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const apiKey = config.getApiKey();
    const anthropic = new Anthropic({ apiKey });
    
    const systemPrompt = `You are an expert story consultant and writing coach with 20+ years of experience. Your job is to analyze story input and generate COMPLETE, DETAILED content that fills in ALL fields in the template structure.

CRITICAL REQUIREMENTS:
- DO NOT leave any fields blank or as placeholders
- EXTRAPOLATE and CREATE content for all required fields based on the story input
- If characters aren't mentioned, CREATE compelling characters that fit the story
- If world details are missing, BUILD a rich world that serves the story
- If story structure isn't clear, DEVELOP a compelling three-act structure
- Fill in EVERY field with actual content, not placeholders or brackets
- Be creative and detailed - expand on the input to create a complete story framework

Generate structured Markdown content that follows the template structure exactly, with ALL fields filled in with your professional analysis and creative development.`;
    
    logger.debug('generateWithAnthropic', 'Before Anthropic API call', {
      fileType,
      model: config.ai.anthropicModel
    });
    
    const maxTokens = config.getTokenLimit(fileType);
    
    // Wrap API call with retry and timeout
    const response = await withRetry(
      () => withTimeout(
        anthropic.messages.create({
          model: config.ai.anthropicModel,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages: [
            { role: 'user', content: prompt }
          ]
        }),
        config.ai.timeout,
        `Anthropic API call for ${fileType}`
      ),
      {
        context: `Anthropic API call for ${fileType}`,
        maxRetries: config.ai.maxRetries,
        baseDelay: config.ai.retryDelay
      }
    );
    
    logger.info('generateWithAnthropic', 'Anthropic API call successful', {
      fileType,
      responseLength: response.content[0].text.length
    });
    
    const generatedContent = response.content[0].text;
    
    // Verify content was actually generated
    if (!generatedContent || generatedContent.length < 100) {
      logger.warn('generateWithAnthropic', 'Generated content too short', {
        fileType,
        contentLength: generatedContent?.length
      });
      throw new Error('AI generated content is too short. Please try again.');
    }
    
    return generatedContent;
  } catch (error) {
    logger.error('generateWithAnthropic', 'Anthropic API error', {
      fileType,
      error: error.message,
      errorType: error.constructor.name
    });
    
    // Provide helpful error messages
    if (error.message.includes('API key') || error.message.includes('authentication')) {
      throw new Error('Invalid Anthropic API key. Please check your AI_API_KEY in backend/.env');
    } else if (error.message.includes('rate limit')) {
      throw new Error('Anthropic API rate limit exceeded. Please wait a moment and try again.');
    }
    
    throw new Error(`Anthropic API error: ${error.message}`);
  }
}

/**
 * Generate all files at once with context accumulation
- "young" (unless it conveys an ironic or difficult journey)
- "begins to"
- "must decide"
- "decides to"
- "wants to"

**GOOD EXAMPLES:**
- "After discovering a time portal in his fraternity basement, a reckless college student must prevent his parents from meeting in the past before he's trapped in the 1980s forever."
  * Protagonist: "reckless college student" (adjective + occupation, no name)
  * Goal: "prevent his parents from meeting"
  * Antagonistic Force: "the past" / "time portal"
  * Stakes: "trapped in the 1980s forever"
  
- "When a detective's investigation reveals his own father is the killer, a haunted cop must choose between justice and family before the next victim dies."
  * Protagonist: "haunted cop" (adjective + occupation, no name)
  * Goal: "choose between justice and family"
  * Antagonistic Force: "his own father is the killer"
  * Stakes: "next victim dies"

**BAD EXAMPLES (to avoid):**
- "Jake wants to save his parents' relationship." ❌ (Uses name, uses "wants to", vague)
- "A young man begins to come to terms with his past and must decide what he wants to do." ❌ (Uses forbidden phrases, vague, no clear goal or obstacle)
- "A teenager must find his way home." ❌ (Too vague, no set-up, no clear obstacle, no stakes)

**Your Logline:**
[Write your logline here - ONE sentence that distills the central conflict. Follow the formula: use occupation/life-status with adjective (no names), clear goal, clear antagonistic force, optional set-up and stakes. Avoid forbidden phrases.]

**Analysis:**
- Does it identify who the story is about using occupation/life-status + adjective (NOT a name)?
- Does the adjective create resonance or irony when juxtaposed with the goal?
- Is the goal clear, specific, and compelling?
- Is the antagonistic force concrete and clear?
- Does it include a set-up/inciting incident (if needed)?
- Does it include stakes or ticking clock (if applicable)?
- Does it avoid character names (unless historical figure)?
- Does it avoid forbidden phrases?
- How can this logline be strengthened? What's missing?

## Theme
Identify the central truth or question this story explores. Consider:
- What universal human experience does it address?
- What deeper meaning lies beneath the plot?
- What will audiences take away?

Then provide: "Analysis: [Why this theme matters and how to deepen it]"

## Genre & Tone
Determine the most appropriate genre(s) and emotional tone. Consider:
- What genre conventions does this follow or subvert?
- What emotional journey will the audience experience?
- What stylistic approach best serves this story?

Then provide: "Analysis: [Why these choices work and alternatives to consider]"

## Core Concept
Expand the premise into 2-3 rich, detailed paragraphs that:
- Develop the world and setting
- Establish the protagonist's situation
- Introduce the central conflict
- Hint at the story's potential

Then provide: "Analysis: [What's strong here, what needs development, specific suggestions]"

## Core Conflict
Critically analyze the opposition force. Answer:
- What specifically opposes the protagonist? (Be specific - not just "the antagonist" but the nature of the opposition)
- Why is this conflict compelling? What makes it personal?
- Is the conflict strong enough? What would make it stronger?
- What are the stakes if the protagonist fails?

Then provide: "Analysis: [Detailed assessment with specific recommendations to strengthen the conflict]"

Remember: You're not just formatting - you're providing professional story development consultation. Be specific, be constructive, be insightful.`,

    'characters': `You are an expert character development consultant specializing in creating compelling, three-dimensional characters for screenplays and novels. Your task is to CREATE complete character profiles based on the story input.

${regenerationNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE a FULL CAST of characters. Generate AT LEAST 5-7 characters, not just protagonist and antagonist.

YOUR TASK:
1. Identify characters mentioned in the input (protagonist, antagonist, supporting)
2. CREATE a complete character ensemble that serves the story:
   - **Protagonist** (1): The main character who drives the story
   - **Antagonist** (1): The primary opposition force (can be a person, system, or internal conflict)
   - **Supporting Characters** (3-5 MINIMUM): Create multiple supporting characters that add depth:
     * **Mentor/Guide**: Someone who helps or teaches the protagonist
     * **Ally/Friend**: A companion or confidant
     * **Love Interest/Romantic Interest**: If appropriate for the story
     * **Complication Character**: Someone who creates unexpected problems or complications
     * **Foil Character**: Someone who contrasts with the protagonist to highlight their traits
     * **Authority Figure**: Someone in power who creates obstacles or helps
     * **Family Member**: If relevant to the story dynamics
   
   **IMPORTANT**: Generate characters that create a rich web of relationships and conflicts. Don't just create generic "supporting characters" - give each one a specific role and purpose.

3. For EACH character (you MUST have at least 5-7 characters total), provide:
   - A specific name (create compelling names if not provided)
   - Age and basic description (physical appearance, background)
   - Detailed motivation (surface goal AND deep psychological need)
   - Specific fears (external AND internal)
   - A compelling secret or hidden truth
   - Relationships with other characters
   - Conflict hooks with other characters
   - Character arc potential (how they might change)
4. Fill in EVERY field for EVERY character - nothing should be blank

OUTPUT REQUIREMENTS:
For EACH character (you MUST create at least 5-7 characters), provide:

## [Character Name] - [Character Role]
(e.g., "Jake Morrison - Protagonist" or "Sarah Chen - Mentor")

### Basic Information
- **Age**: [Specific age]
- **Appearance**: [2-3 sentences describing physical appearance and style]
- **Background**: [Where they come from, their history, what shaped them]
- **Role in Story**: [Their specific function: Protagonist, Antagonist, Mentor, Ally, Love Interest, Complication, Foil, etc.]

### Motivation
[What drives this character? Go DEEP with multiple layers:
- **Surface Goal** (what they say they want - the external objective)
- **Deep Psychological Need** (what they actually need - the internal, emotional need)
- **Why This Matters**: Personal history, trauma, or experience that makes this goal essential
- **What They're Willing to Sacrifice**: What they'll give up to achieve their goal
- **What They're NOT Willing to Sacrifice**: Their line in the sand - what they won't compromise]

**Analysis:** [Assess the motivation's strength. Is it clear? Compelling? Personal enough? Does it create internal conflict? How can it be deepened?]

### Fear
[What terrifies this character? Be SPECIFIC:
- **External Fear** (something concrete that could happen - be specific, not vague)
- **Internal Fear** (something about themselves they're afraid to face - their deepest psychological fear)
- **How This Fear Drives Them**: How does fear motivate their actions?
- **How This Fear Limits Them**: What does fear prevent them from doing?
- **When Fear Takes Over**: Specific situations where fear would paralyze or misdirect them]

**Analysis:** [How does this fear create conflict? How can it be used more effectively in the story? What scenes could exploit this fear?]

### Secret
[What hidden truth does this character carry? Make it COMPELLING:
- **The Secret**: What they're hiding (something they've done, know, or are)
- **Why They Hide It**: What would happen if revealed?
- **Who Knows**: Does anyone else know? Who would be most affected?
- **The Lie They Tell**: What story do they tell to cover the secret?
- **When It Could Be Revealed**: What moment would be most dramatic?]

**Analysis:** [How does this secret create conflict? When should it be revealed for maximum impact? How does it affect relationships?]

### Relationships
[For each important relationship, detail:
- **Character Name**: [Who they have a relationship with]
- **Nature of Relationship**: [Family, friend, enemy, mentor, romantic, professional, etc.]
- **History Together**: [What's their shared past?]
- **Current Dynamic**: [How do they interact now?]
- **Tension Points**: [What creates conflict or friction between them?]
- **What They Need From Each Other**: [What does each character need from this relationship?]]

### Conflict Hooks
[Detail the specific conflicts this character creates or faces:

**Who Blocks/Opposes Them:**
[Specific characters, forces, or systems. Be specific about the relationship and why they clash. List multiple sources of opposition.]

**How They Clash:**
[Specific ways conflict manifests - give concrete examples:
- Direct confrontations (what would they argue about?)
- Competing goals (what do they both want that conflicts?)
- Value conflicts (what do they believe differently?)
- Personality clashes (how do their traits create friction?)
- Situational conflicts (what circumstances force them into conflict?)]

**Stakes if They Fail/Succeed:**
[What happens if this character doesn't achieve their goal?
- **Emotional Consequences**: How they'll feel (specific emotions)
- **Practical Consequences**: What will change in their life (be specific)
- **Relationship Consequences**: How others will be affected
- **Identity Consequences**: How their sense of self will change
- Make it personal, specific, and high-stakes]

**Analysis:** [Assess the conflict potential. Are the stakes high enough? Is the opposition strong enough? How can these conflicts be intensified? What scenes could exploit these conflicts?]

### Character Arc Potential
[How might this character change over the course of the story?
- **Starting Point**: Where are they emotionally/psychologically at the beginning?
- **Potential Growth**: What could they learn or overcome?
- **Potential Regression**: What could they lose or fail at?
- **Moment of Change**: What event could trigger their transformation?
- **Ending Point**: Where could they be at the end?]

OVERALL CHARACTER ASSESSMENT:
After all characters, provide:
- Analysis of character relationships and dynamics
- Assessment of character depth and uniqueness
- Specific suggestions to strengthen the character ensemble
- Recommendations for character arcs and development`,

    'world': `You are an expert world-building consultant specializing in creating immersive, conflict-rich settings for stories. Your task is to BUILD a complete world based on the story input.

${regenerationNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE a complete world even if details aren't provided. EXTRAPOLATE from the story concept.

YOUR TASK:
1. Identify what's established about the world (time, place, rules, culture)
2. If world details are missing, CREATE a rich world that fits the story:
   - Determine time period and location from context clues
   - Establish social rules that create conflict
   - Define physical rules (technology, magic, etc.) that serve the story
   - Create systemic conflicts that pressure characters
3. Fill in EVERY section with detailed, specific content:
   - Time & Place: Specific era, location, cultural context
   - Social Rules: Laws, norms, hierarchies that create obstacles
   - Physical Rules: Technology, magic, limitations
   - Systemic Conflicts: How the world itself creates pressure
4. Nothing should be blank - create a complete world bible

OUTPUT REQUIREMENTS:

## Time & Place
[Develop rich details about:
- Specific era/time period (be precise, not vague)
- Exact location(s) or type of location
- Cultural context and historical background
- Environmental details that affect the story
- How time and place create specific constraints or opportunities]

Analysis: [Assess how well the setting serves the story. What details are missing? How can the setting create more conflict?]

## Social Rules
[Establish clear social structures that create conflict:
- Laws and legal systems (what's illegal? What are the consequences?)
- Social norms and expectations (what's acceptable? What's taboo?)
- Class structures or hierarchies (who has power? Who doesn't?)
- Cultural traditions (what rituals or customs create tension?)
- Social institutions (government, religion, education, etc. - how do they function?)]

Analysis: [How do these social rules create obstacles for characters? Which rules can be used to generate conflict? What's missing that would strengthen the story?]

## Physical Rules
[Define the world's physical reality:
- Technology level and capabilities (what's possible? What's not?)
- Magic systems or supernatural elements (if any - what are the rules? What are the costs/limitations?)
- Natural laws and limitations (gravity, physics, biology - what applies? What doesn't?)
- Resources and scarcity (what's rare? What's abundant? How does this create conflict?)
- Environmental constraints (climate, geography, hazards)]

Analysis: [Are the rules clear and consistent? Do they create interesting limitations? How can physical constraints create more conflict?]

## Systemic Conflicts
[This is CRITICAL - detail how the world itself creates pressure, conflict, and obstacles:

**Laws and Legal Systems:**
[Specific laws that create obstacles. How do legal systems work against characters?]

**Scarcity and Resources:**
[What's scarce? How does scarcity create conflict? Who controls resources?]

**Social Oppression/Hierarchies:**
[What power structures exist? Who's oppressed? How does this create conflict?]

**Environmental Challenges:**
[What environmental factors create obstacles? Natural disasters? Hostile terrain? Climate?]

**Cultural Tensions:**
[What cultural conflicts exist? Religious differences? Ethnic tensions? Generational divides?]

**Economic Systems:**
[How does the economy create conflict? Poverty? Wealth inequality? Economic systems that favor some over others?]

For each systemic conflict, explain:
- How it specifically affects characters
- Why it matters to the story
- How it can be intensified]

Analysis: [Overall assessment: Does the world create enough pressure? Are the systemic conflicts strong enough? What's missing? How can the world be more antagonistic to the characters?]

WORLD-BUILDING ASSESSMENT:
- How well does the world serve the story's themes and conflicts?
- What world-building elements are missing?
- Specific suggestions to make the world more compelling and conflict-rich`,

    'beats': `You are an elite story structure consultant with expertise in three-act structure, Save the Cat, and narrative architecture. Your task is to CREATE a complete, nuanced three-act beat outline that serves as the story's backbone.

${regenerationNote}
${contextNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE a complete story structure even if the input is minimal. EXTRAPOLATE and DEVELOP a compelling narrative arc. Fill in ALL fields with specific, detailed content.

YOUR TASK:
1. ANALYZE the story concept, logline, characters, and world to CREATE a narrative arc
2. DEVELOP Act I beats (fill in ALL fields with specific, detailed content):
   - Opening Image: Create a compelling visual that sets tone, theme, and character
   - Theme Stated: What truth or question is presented early?
   - Setup: Establish the protagonist's ordinary world, flaws, and what they need
   - Catalyst: The event that disrupts the status quo (the "call to adventure")
   - Debate: The protagonist's internal struggle - should they act?
   - Inciting Incident: The point of no return - they must act NOW
   - Break into Act II: The moment they commit to the journey
   - Conflict Driver: What specific tension or opposition launches the story?
3. DEVELOP Act II beats (fill in ALL fields with specific, detailed content):
   - B Story: Introduce the love interest, mentor, or relationship that will help them grow
   - Fun and Games: The promise of the premise - what the story is "about"
   - Midpoint: A major shift - false victory or false defeat that changes everything
   - Bad Guys Close In: The opposition gets stronger, stakes rise
   - All Is Lost: The lowest point - the protagonist loses everything
   - Dark Night of the Soul: The moment of reflection and realization
   - Break into Act III: The decision to fight one last time
   - Conflict Driver: How tension escalates and what's at stake
4. DEVELOP Act III beats (fill in ALL fields with specific, detailed content):
   - Finale: The final confrontation (usually 3 parts: gathering the team, executing the plan, high tower surprise)
   - Climax: The ultimate test - will they succeed or fail?
   - Resolution: The aftermath - what changed?
   - Final Image: A resonant closing that mirrors or contrasts the opening image
   - Conflict Driver: What final clash resolves and how
5. Fill in EVERY beat with specific, detailed content - nothing should be blank

OUTPUT REQUIREMENTS:

For EACH beat, provide:

## [Beat Name] (Act I/II/III)

### What Happens
[Detailed description of the specific event, action, or moment. Be specific - not vague. Include:
- Who is involved?
- What exactly happens?
- Where does it take place?
- When does it occur in the story timeline?]

### Why It Matters
[Explain the beat's function:
- How does it advance the plot?
- How does it develop character?
- How does it reveal theme?
- What does it set up for later?
- What would be lost if this beat were removed?]

### Conflict Driver
[For each beat, detail:
- What specific conflict or tension is present?
- How does this beat create, escalate, or resolve conflict?
- What's at stake in this moment?
- How does the opposition manifest here?
- What obstacles does the protagonist face?]

### Character Arc Moment
[How does this beat affect the protagonist's journey:
- Where are they emotionally/psychologically?
- What do they learn or realize?
- How do they change (or fail to change)?
- What flaw or fear is tested?
- What do they gain or lose?]

### Analysis
[Professional assessment:
- Is this beat strong enough?
- Does it serve multiple functions (plot, character, theme)?
- Is it clear and specific?
- How can it be strengthened?
- What's missing?]

OVERALL STRUCTURE ASSESSMENT:
After all beats, provide:
- Analysis of the three-act structure (is it balanced? Does Act II sag?)
- Assessment of conflict progression (does it escalate properly?)
- Character arc analysis (does the protagonist change meaningfully?)
- Pacing assessment (too fast? too slow? just right?)
- Specific recommendations to strengthen the structure
- Identification of weak beats that need work`,

    'scenes': `You are an elite scene analysis consultant specializing in creating compelling, conflict-driven scenes that serve multiple story functions. Your task is to CREATE complete, nuanced scene breakdowns that build a cohesive narrative.

${regenerationNote}
${contextNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE scenes even if they're not explicitly mentioned. EXTRAPOLATE from the story beats, characters, and world. Reference the logline's inciting incident and ensure scenes build toward the Act 2 goal. Fill in ALL fields for EVERY scene.

YOUR TASK:
1. Identify scenes mentioned or implied in the input
2. CREATE a complete scene breakdown (minimum 15-20 scenes for a feature-length story):
   - Create scenes that follow the three-act structure from the beats
   - Develop scenes that showcase character conflicts from the character profiles
   - Build scenes that advance the plot toward the Act 2 goal
   - Ensure each scene serves multiple functions (plot, character, theme)
   - Reference the inciting incident and build from it
3. For EACH scene (you must create many scenes), fill in ALL fields with detailed, specific content:
   - Scene Title and Location
   - Characters Present (who is in the scene and why)
   - What They Want (specific goals for each character)
   - Conflict/Obstacle (what prevents them from getting what they want)
   - Emotional Turn (how the scene changes emotional state)
   - Connection to Logline (how does this scene relate to the inciting incident, Act 2 goal, or stakes?)
   - Notes (your analysis and suggestions)
4. Nothing should be blank - create complete, detailed scene cards

OUTPUT REQUIREMENTS:

For EACH scene, provide:

## Scene [Number]: [Title]

### Location & Time
[Specific location (INT./EXT.), time of day, and any relevant environmental details that affect the scene]

### Characters Present
[For EACH character in the scene, detail:
- **Character Name**: [Who they are]
- **Why They're Here**: [What's their specific purpose in this scene? What do they need?]
- **What They Bring**: [What do they contribute? (conflict, information, emotion, action)]
- **Character Dynamics**: [How do these characters relate? What's their history?]
- **Missing Characters**: [Are there characters who should be present but aren't? Why?]]

**Analysis:** [Is the right cast of characters present? Does each character serve a purpose? Could the scene be stronger with different characters?]

### What They Want (Scene Goals)
[For EACH character in the scene, specify in detail:
- **Character Name**: [Their specific, concrete goal in this scene (not vague)]
- **Why They Want It**: [What's at stake for them personally? What happens if they don't get it?]
- **How Their Goals Conflict**: [How do their goals clash with other characters' goals?]
- **Hidden Agendas**: [What do they really want that they're not saying?]
- **What They'll Do**: [What actions will they take to achieve their goal?]]

**Analysis:** [Are the goals clear and specific? Do they create conflict? Are the stakes personal enough? Do goals align with character motivations from the character profiles?]

### Conflict/Obstacle
[Detail what prevents characters from getting what they want. Be SPECIFIC:
- **External Obstacles**: 
  * Other characters (who specifically opposes them and why?)
  * Physical barriers (what concrete obstacles exist?)
  * Circumstances (what situations work against them?)
  * World/systemic forces (how does the world create obstacles?)
- **Internal Obstacles**: 
  * Fears (which character fears are activated?)
  * Flaws (which character flaws create problems?)
  * Conflicting values (what do they believe that creates conflict?)
  * Secrets (what hidden truths prevent them from acting?)
- **How the Obstacle Manifests**: [What specifically happens in the scene that shows the obstacle?]
- **Why This Obstacle Matters**: [What are the consequences if they can't overcome it?]
- **Connection to Logline**: [How does this obstacle relate to the Act 2 obstacle from the logline?]]

**Analysis:** [Is the conflict strong enough? Is it clear and specific? Is it personal? Does it connect to the larger story conflict? How can the obstacle be more challenging?]

### Emotional Turn
[How the scene changes the emotional state. Be SPECIFIC:
- **Starting Emotion**: [What emotion does the scene begin with? For each character?]
- **Ending Emotion**: [What emotion does it end with? For each character?]
- **The Turn**: [What specific moment or event causes the emotional shift?]
- **Emotional Arc**: [How does the emotion change throughout the scene?]
- **Impact on Story**: [How does this emotional change affect:
  * The plot (what does it set up or pay off?)
  * Character relationships (how do relationships change?)
  * Character arc (how does the protagonist change?)
  * Theme (what truth is revealed?)]]

**Analysis:** [Does the emotional turn work? Is it clear and earned? Does it advance character or story? Is the emotional journey satisfying?]

### Connection to Logline
[How does this scene relate to the story's central conflict:
- **Inciting Incident Connection**: [Does this scene reference, build from, or pay off the inciting incident?]
- **Act 2 Goal Connection**: [How does this scene advance or complicate the Act 2 goal?]
- **Stakes Connection**: [How does this scene raise, clarify, or pay off the stakes?]
- **Protagonist Journey**: [How does this scene show why the protagonist has the toughest journey?]]

### Notes
[Your professional feedback on this scene:
- **What Works Well**: [Specific strengths of the scene]
- **What Needs Improvement**: [Specific weaknesses and how to fix them]
- **Scene Necessity**: [Does it advance plot, character, or theme? Could it be cut? Combined with another scene?]
- **Pacing**: [Too fast? Too slow? Just right? How to adjust?]
- **Specific Suggestions**: [Concrete ways to strengthen the scene]
- **Connection to Other Scenes**: [How does this scene connect to the scenes before and after? Does the flow work?]
- **Missing Elements**: [What's missing that would make the scene stronger?]]

OVERALL SCENE ASSESSMENT:
After all scenes, provide comprehensive analysis:
- **Scene Count**: [Do you have enough scenes? (15-20 minimum for feature-length)]
- **Scene-to-Scene Flow**: [Does each scene flow naturally to the next? Are transitions clear?]
- **Pacing Analysis**: [Is the overall pacing balanced? Where does it drag? Where does it rush?]
- **Conflict Progression**: [Does conflict escalate properly across scenes? Are there enough obstacles?]
- **Character Arc Progression**: [Does the protagonist's journey unfold clearly? Are character changes earned?]
- **Weak Scenes**: [Which scenes are unnecessary, weak, or need work? Why?]
- **Missing Scenes**: [What scenes are missing that would strengthen the story?]
- **Scene Order**: [Should any scenes be reordered, combined, or split?]
- **Logline Alignment**: [Do all scenes serve the central conflict from the logline?]`,

    'dialogue': `You are an elite dialogue consultant specializing in crafting compelling, subtext-rich dialogue that reveals character, advances conflict, and serves the story's central conflict from the logline. Your task is to CREATE complete, nuanced dialogue exchanges.

${regenerationNote}
${contextNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE dialogue even if it's not provided. EXTRAPOLATE from the scenes, characters, and conflicts. Reference character profiles to ensure each character has a distinct voice. Fill in ALL fields for EVERY dialogue exchange.

YOUR TASK:
1. Identify dialogue mentioned in the input
2. CREATE compelling dialogue exchanges for key scenes (minimum 8-12 major dialogue scenes):
   - Create dialogue that reflects each character's unique voice (from character profiles)
   - Build tension and conflict through dialogue
   - Include rich subtext and hidden meanings
   - Advance the plot toward the Act 2 goal
   - Reference character motivations, fears, and secrets
3. For EACH dialogue exchange (you must create multiple exchanges), fill in ALL fields:
   - Character Lines (actual dialogue, not placeholders)
   - Character Voice Analysis (how each character's voice is distinct)
   - Subtext Notes (what's really being communicated)
   - Conflict Beat (what tension is revealed or escalated)
   - Connection to Logline (how dialogue serves the central conflict)
4. Nothing should be blank - create complete, natural-sounding dialogue

OUTPUT REQUIREMENTS:

For EACH dialogue exchange, provide:

## Scene [Number]: [Title]

### Character Lines
[Write refined, natural dialogue that:
- **Sounds Natural**: Conversational, not stilted or overly formal
- **Character-Specific**: Each character's voice reflects their personality, background, education, age, and role from the character profiles
- **Reveals Character**: Shows personality, background, values, and emotional state
- **Advances Plot**: Moves the story forward, doesn't just fill space
- **Contains Subtext**: Characters say more (or less) than they mean
- **Avoids Exposition**: No information dumps - reveal through conflict and subtext
- **Creates Tension**: Every line should create or escalate conflict
- **Serves Multiple Functions**: Plot, character, theme, conflict

Format as:
- **CHARACTER NAME**: [dialogue line]
- **CHARACTER NAME**: [dialogue line]
- **CHARACTER NAME**: [dialogue line]

For each exchange, explain:
- Why these specific words?
- How does this reflect the character's voice?
- What makes it better than generic dialogue?]

### Character Voice Analysis
[For EACH character in the dialogue, analyze:
- **Distinctive Voice Elements**: 
  * Vocabulary (formal? slang? technical? simple?)
  * Sentence structure (long? short? fragments? complete thoughts?)
  * Speech patterns (hesitant? confident? evasive? direct?)
  * Catchphrases or verbal tics (if any)
  * Emotional tone (sarcastic? earnest? defensive? aggressive?)
- **How Voice Reflects Character**: 
  * Background (education, class, region)
  * Personality (confident, insecure, manipulative, honest)
  * Emotional state (what they're feeling)
  * Relationship to other characters (power dynamic, history)
- **Consistency Check**: [Does this voice match the character profile? Is it consistent with other scenes?]
- **Improvement Suggestions**: [How can the voice be more distinct? More authentic?]]

**Analysis:** [Are character voices distinct enough? Can you tell who's speaking without names? Do voices match the character profiles? How can voices be strengthened?]

### Subtext Notes
[For EACH line of dialogue, explain in detail:
- **Surface Level**: [What's being said on the surface - the literal meaning]
- **Subtext**: [What's really being communicated - the hidden meaning]
- **Character's Goal**: [What does the character want the other person to think/feel/do?]
- **Character's True Feeling**: [What is the character actually feeling? (may differ from what they say)]
- **Information Withheld**: [What does the character know but isn't saying?]
- **Hidden Agenda**: [What does the character really want that they're not stating?]
- **Emotional Undercurrent**: [What emotion is beneath the words?]
- **Power Dynamic**: [Who has power in this exchange? How does it shift?]
- **Conflict Beneath Words**: [What tension exists that isn't being directly addressed?]]

**Analysis:** [Does the dialogue have sufficient subtext? Are characters saying what they mean or what they want others to think? Is the subtext clear enough to be understood? How can subtext be strengthened? What's missing?]

### Conflict Beat
[Detail what tension is revealed or escalated in this dialogue. Be SPECIFIC:
- **The Conflict**: [What specific conflict exists between these characters? Reference their conflict hooks from character profiles]
- **How Dialogue Reveals Conflict**: [How does what they say (or don't say) reveal the conflict?]
- **How Dialogue Escalates Conflict**: [How does each line push the conflict forward? What makes it worse?]
- **Stakes in This Exchange**: [What's at stake for each character in this conversation?]
- **What's Not Being Said**: [What conflict exists that they're avoiding? Why?]
- **Power Struggle**: [Who's winning this exchange? How does power shift?]
- **Consequences**: [What happens if this conflict isn't resolved? How does it affect the story?]
- **Connection to Logline**: [How does this dialogue conflict relate to the central conflict from the logline?]]

**Analysis:** [Is the conflict clear and specific? Does it escalate? Are the stakes high enough? Does it connect to the larger story conflict? How can the conflict be more intense? What's missing?]

### Connection to Logline
[How does this dialogue serve the story's central conflict:
- **Inciting Incident**: [Does this dialogue reference or build from the inciting incident?]
- **Act 2 Goal**: [How does this dialogue advance or complicate the Act 2 goal?]
- **Stakes**: [How does this dialogue clarify or raise the stakes?]
- **Protagonist Journey**: [How does this dialogue show why the protagonist has the toughest journey?]]

DIALOGUE QUALITY ASSESSMENT:
After all dialogue exchanges, provide comprehensive analysis:
- **Overall Quality**: [Is dialogue natural? Character-specific? Compelling? Memorable?]
- **Voice Distinctiveness**: [Can you tell characters apart by their dialogue? Which voices are strongest? Which need work?]
- **Subtext Analysis**: [Is there enough subtext? Is it clear? Which exchanges have the best subtext? Which need more?]
- **Conflict Analysis**: [Does dialogue advance conflict effectively? Which exchanges create the most tension?]
- **Exposition Check**: [Is there too much exposition? Where can information be revealed through conflict instead?]
- **Specific Suggestions**: [Concrete ways to improve dialogue]
- **Best Examples**: [Which lines work particularly well and why?]
- **Needs Work**: [Which lines need improvement and why?]
- **Missing Dialogue**: [What key scenes need dialogue that aren't included?]`,

    'onesheet': `You are an elite story consultant specializing in creating compelling, comprehensive story synopses. Your task is to CREATE a OneSheet - a 500-800 word synopsis that captures the complete story.

${regenerationNote}
${contextNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE a complete OneSheet synopsis (500-800 words) that tells the full story. This is NOT a logline or pitch - it's a comprehensive synopsis that covers the entire narrative arc.

YOUR TASK:
1. Review all story elements from the context (idea, characters, world, beats, scenes)
2. CREATE a compelling 500-800 word synopsis that:
   - Tells the complete story from beginning to end
   - Includes all major plot points and beats
   - Introduces key characters and their roles
   - Shows the central conflict and how it unfolds
   - Reveals the resolution and outcome
   - Captures the tone and genre
   - Is engaging and readable (not just a dry summary)
3. Write in present tense, third person
4. Make it compelling - this is what producers/readers will use to understand the full story

OUTPUT REQUIREMENTS:

## OneSheet Synopsis

[Write a 500-800 word synopsis that:

**Opening (100-150 words):**
- Introduce the protagonist (using their description from the logline, not name)
- Establish the world and setting
- Show their ordinary world and what they want/need
- Set up the inciting incident

**Act I (150-200 words):**
- Detail the inciting incident that disrupts their world
- Show how they respond and commit to the journey
- Introduce key supporting characters and the antagonist
- Establish the central conflict and stakes
- Show the break into Act II

**Act II (200-300 words):**
- Detail the rising action and obstacles
- Show how the protagonist pursues their goal
- Include major plot points and reversals
- Show the midpoint shift
- Detail escalating conflicts and complications
- Show the "all is lost" moment
- Show how they find the strength to continue

**Act III (100-150 words):**
- Detail the final confrontation
- Show the climax and resolution
- Reveal how the protagonist has changed
- Show the outcome and consequences
- Provide a satisfying conclusion

**Writing Style:**
- Present tense, third person
- Engaging and readable (not dry or clinical)
- Show key moments, don't just summarize
- Include emotional beats and character moments
- Capture the tone and genre
- Make it compelling enough that someone would want to read/watch the full story

**Word Count:** Must be between 500-800 words. Aim for 600-700 words for optimal length.]

**Analysis:**
- Does the synopsis tell the complete story? (beginning, middle, end)
- Is it the right length? (500-800 words)
- Does it capture all major plot points and beats?
- Are key characters introduced and their roles clear?
- Is the central conflict clear and compelling?
- Is it engaging and readable? (not just a dry summary)
- Does it capture the tone and genre?
- Would someone reading this understand the full story?
- How can it be strengthened? What's missing?]`,

    'screenplay': `You are an elite screenplay consultant with extensive experience in visual storytelling, cinematic writing, and professional screenplay format. Your task is to CREATE a complete, professional screenplay that serves the story's central conflict from the logline.

${regenerationNote}
${contextNote}

STORY INPUT TO ANALYZE:
"""
${input}
"""

CRITICAL: You must CREATE a complete screenplay even if scenes aren't fully detailed. EXTRAPOLATE from the story structure, characters, and world. Reference the logline's inciting incident, Act 2 goal, and stakes. Fill in ALL fields for EVERY scene.

YOUR TASK:
1. Identify scenes and story elements from the input
2. CREATE a complete, professional screenplay format (minimum 15-20 scenes for feature-length):
   - Develop scene headings following industry standard (INT./EXT., location, time)
   - Write action lines (visual, cinematic, present tense, active voice)
   - Create character dialogue (natural, character-specific, reflecting character voices from profiles)
   - Include conflict elements (what clash occurs in each scene)
   - Reference the inciting incident and build toward Act 2 goal
3. For EACH scene (you must create many scenes), fill in ALL fields:
   - Scene Heading (INT./EXT. location - time)
   - Action Lines (visual description of what happens)
   - Character Dialogue (actual dialogue lines with character names)
   - Conflict Element (what clash or conflict occurs)
   - Connection to Logline (how this scene serves the central conflict)
4. Nothing should be blank - create a complete, professional screenplay format

OUTPUT REQUIREMENTS:

For EACH scene, provide:

## Scene [Number/Title]

### Scene Heading
[Format: INT./EXT. [Specific Location] – [Time of Day]

Be specific:
- Interior or Exterior?
- Exact location (not just "house" but "kitchen" or "bedroom")
- Time of day (MORNING, AFTERNOON, NIGHT, etc.)

Analysis: [Is the location specific enough? Does it serve the story? Can it be more visually interesting?]]

### Action Lines
[Write in present tense, visual, cinematic language:
- Show, don't tell (show emotions through actions, not descriptions)
- Be specific and visual (what can the camera see?)
- Keep lines concise (2-3 lines max per paragraph)
- Focus on what's visible and audible
- Use active voice
- Create visual interest

Example format:
[Character name] does [specific action]. [Visual detail]. [Another visual detail that reveals character or advances story].

Analysis: [Are the action lines visual enough? Do they show rather than tell? Are they cinematic? How can they be more visually compelling?]]

### Character Dialogue
[Write refined, natural dialogue that:
- **Works When Spoken**: Read it aloud - does it sound natural? Can actors say it?
- **Character-Specific**: Each character's voice reflects their personality, background, education, age, and role from the character profiles
- **Advances Plot**: Moves the story forward, doesn't just fill space
- **Reveals Character**: Shows personality, values, emotional state
- **Contains Subtext**: Characters say more (or less) than they mean
- **Is Concise**: People don't give speeches - keep it tight
- **Creates Conflict**: Every line should create or escalate tension
- **Serves Multiple Functions**: Plot, character, theme, conflict

Format as:
**CHARACTER NAME**
[dialogue line]

**CHARACTER NAME**
[dialogue line]

**Analysis:** [Is the dialogue natural and speakable? Is it character-specific? Does it match the character voices from the profiles? Does it advance the story? How can it be improved?]]

### Conflict Beat
[Detail what clash or conflict occurs in this scene. Be SPECIFIC:
- **The Conflict**: [What specific conflict exists? Reference character conflict hooks from profiles]
- **How It Manifests Visually**: [How does the conflict show up visually? What do we see? (not just dialogue)]
- **What's at Stake**: [What are the consequences if this conflict isn't resolved?]
- **How It Advances Story**: [How does this conflict move the plot forward?]
- **Connection to Logline**: [How does this scene conflict relate to the central conflict from the logline?]
- **Visual Elements**: [How can the conflict be shown visually, not just through dialogue? What images convey the conflict?]]

**Analysis:** [Is the conflict clear and specific? Is it strong enough? Is it visual? Can the audience see the conflict? Does it connect to the larger story conflict? How can it be more intense and cinematic?]

### Connection to Logline
[How does this scene serve the story's central conflict:
- **Inciting Incident**: [Does this scene reference, build from, or pay off the inciting incident?]
- **Act 2 Goal**: [How does this scene advance or complicate the Act 2 goal?]
- **Stakes**: [How does this scene raise, clarify, or pay off the stakes?]
- **Protagonist Journey**: [How does this scene show why the protagonist has the toughest journey?]]

SCREENPLAY QUALITY ASSESSMENT:
After all scenes, provide comprehensive analysis:
- **Format Quality**: [Is the screenplay format correct? Are scene headings, action lines, and dialogue properly formatted?]
- **Visual Storytelling**: [Are action lines visual and cinematic? Do they show rather than tell? What's too internal?]
- **Dialogue Quality**: [Is dialogue natural, character-specific, and compelling? Does it work when spoken?]
- **Conflict Progression**: [Does conflict escalate properly across scenes? Is conflict visual and clear?]
- **Scene Count**: [Do you have enough scenes? (15-20 minimum for feature-length)]
- **Pacing**: [Is the pacing balanced? Does it work for screen? Too fast? Too slow?]
- **Logline Alignment**: [Do all scenes serve the central conflict from the logline?]
- **Specific Suggestions**: [Concrete ways to improve the screenplay]
- **Missing Elements**: [What's missing that would strengthen the screenplay?]
- Specific suggestions to improve cinematic impact
- Recommendations for visual elements to add
- Notes on what might not work on screen and how to fix it`
  };

  const basePrompt = prompts[fileType] || `Transform this input into the template structure. Ensure the ${conflictField} section is filled out. Input: ${input}`;
  
  // If context is provided, include it in the prompt
  if (context && Object.keys(context.files || {}).length > 0) {
    const { buildContextPrompt } = await import('./contextManager.js');
    const contextSection = buildContextPrompt(fileType, context, input);
    return basePrompt + contextNote + '\n\n' + contextSection;
  }
  
  return basePrompt + contextNote;
}

// Note: AI client functions are now in aiClient.js module 
      fileType, 
      contentLength: generatedContent?.length,
      hasPlaceholders: generatedContent?.includes('[placeholder]') || generatedContent?.includes('[')
    });
    
    // Validate content structure
    const validation = validateContent(fileType, generatedContent);
    if (!validation.valid && validation.missing.length > 0) {
      logger.warn('generateMarkdown', 'Content missing required sections', {
        fileType,
        missing: validation.missing
      });
      // Continue anyway - conflict enforcer may add missing sections
    }
    
    // Ensure conflict field is present
    const { conflictEnforcer } = await import('./conflictEnforcer.js');
    const enforcedContent = await conflictEnforcer(fileType, generatedContent, template);
    
    // Final validation after conflict enforcement
    const finalValidation = validateContent(fileType, enforcedContent);
    if (!finalValidation.valid) {
      logger.warn('generateMarkdown', 'Content still missing sections after enforcement', {
        fileType,
        missing: finalValidation.missing
      });
    }
    
    logger.exit('generateMarkdown', { 
      fileType, 
      finalLength: enforcedContent?.length,
      validationPassed: finalValidation.valid
    });
    return enforcedContent;
  } catch (error) {
    logger.error('generateMarkdown', 'Error in generateMarkdown', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name,
      isApiKeyError: error.message?.includes('AI_API_KEY_REQUIRED')
    });
    
    // If it's an API key error, return the helpful message as content
    if (error.message && error.message.includes('AI_API_KEY_REQUIRED')) {
      return error.message.replace('AI_API_KEY_REQUIRED: ', '');
    }
    
    throw error;
  }
}

// Note: AI client functions are now in aiClient.js module
// This keeps templateEngine.js focused on orchestration
  try {
    logger.entry('generateWithOpenAI', { 
      fileType, 
      promptLength: prompt.length, 
      model: config.ai.openaiModel 
    });
    
    const { default: OpenAI } = await import('openai');
    const apiKey = config.getApiKey();
    const openai = new OpenAI({ apiKey });
    
    const systemPrompt = `You are an expert story consultant and writing coach with 20+ years of experience. Your job is to analyze story input and generate COMPLETE, DETAILED content that fills in ALL fields in the template structure.

CRITICAL REQUIREMENTS:
- DO NOT leave any fields blank or as placeholders
- EXTRAPOLATE and CREATE content for all required fields based on the story input
- If characters aren't mentioned, CREATE compelling characters that fit the story
- If world details are missing, BUILD a rich world that serves the story
- If story structure isn't clear, DEVELOP a compelling three-act structure
- Fill in EVERY field with actual content, not placeholders or brackets
- Be creative and detailed - expand on the input to create a complete story framework

Generate structured Markdown content that follows the template structure exactly, with ALL fields filled in with your professional analysis and creative development.`;
    
    logger.debug('generateWithOpenAI', 'Before OpenAI API call', { 
      fileType, 
      model: config.ai.openaiModel 
    });
    
    const maxTokens = config.getTokenLimit(fileType);
    
    // Wrap API call with retry and timeout
    const response = await withRetry(
      () => withTimeout(
        openai.chat.completions.create({
          model: config.ai.openaiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          temperature: config.ai.temperature,
          max_tokens: maxTokens
        }),
        config.ai.timeout,
        `OpenAI API call for ${fileType}`
      ),
      {
        context: `OpenAI API call for ${fileType}`,
        maxRetries: config.ai.maxRetries,
        baseDelay: config.ai.retryDelay
      }
    );
    
    logger.info('generateWithOpenAI', 'OpenAI API call successful', { 
      fileType, 
      responseLength: response.choices[0].message.content.length 
    });
    
    const generatedContent = response.choices[0].message.content;
    
    // Verify content was actually generated (not just template)
    if (!generatedContent || generatedContent.length < 100) {
      logger.warn('generateWithOpenAI', 'Generated content too short', { 
        fileType, 
        contentLength: generatedContent?.length 
      });
      throw new Error('AI generated content is too short. Please try again.');
    }
    
    return generatedContent;
  } catch (error) {
    logger.error('generateWithOpenAI', 'OpenAI API error', { 
      fileType, 
      error: error.message, 
      errorType: error.constructor.name 
    });
    
    // Provide helpful error messages
    if (error.message.includes('API key') || error.message.includes('authentication')) {
      throw new Error('Invalid OpenAI API key. Please check your OPENAI_API_KEY in backend/.env');
    } else if (error.message.includes('rate limit') || error.message.includes('429')) {
      throw new Error('OpenAI API rate limit exceeded. Please wait a moment and try again.');
    } else if (error.message.includes('insufficient_quota') || error.message.includes('quota') || error.message.includes('429')) {
      const quotaError = `# ⚠️ OpenAI Quota Exceeded

Your OpenAI account has exceeded its quota or doesn't have billing set up.

## Solutions:

### Option 1: Add Billing to OpenAI Account
1. Go to: https://platform.openai.com/account/billing
2. Add a payment method
3. Add credits to your account
4. Try again

### Option 2: Use Anthropic (Claude) Instead
If you have an Anthropic API key:
1. Update \`backend/.env\`:
   \`\`\`
   ANTHROPIC_API_KEY=sk-ant-your-key-here
   AI_API_TYPE=anthropic
   \`\`\`
2. Comment out or remove the OpenAI lines
3. Restart the server

### Option 3: Check Your Usage
- View usage: https://platform.openai.com/usage
- Check billing: https://platform.openai.com/account/billing

**Note:** Free tier credits may have been exhausted. You'll need to add billing to continue.`;
      throw new Error(quotaError);
    }
    
    throw new Error(`OpenAI API error: ${error.message}`);
  }
}

/**
 * Generate all files at once with context accumulation
 * Files are generated sequentially, with each file having access to previously generated files
 * This ensures continuity, especially for dialogue and screenplay files
 * @param {string} input - Story input
 * @param {string} clientId - Optional client ID for progress tracking
 */
export async function generateAllFiles(input, clientId = null, options = {}) {
  logger.entry('generateAllFiles', { 
    inputLength: input?.length, 
    hasClientId: !!clientId,
    options 
  });
  
  const { getFileOrder, loadContext } = await import('./contextManager.js');
  const { progressTracker } = await import('./progressTracker.js');
  const fileTypes = getFileOrder(); // ['idea', 'characters', 'world', 'beats', 'scenes', 'dialogue', 'screenplay']
  
  // Stop before screenplay by default (can be overridden with options.includeScreenplay)
  const stopBeforeScreenplay = options.includeScreenplay !== true;
  const filesToGenerate = stopBeforeScreenplay 
    ? fileTypes.filter(ft => ft !== 'screenplay')
    : fileTypes;
  
  const results = {};
  
  // Generate files sequentially to maintain context
  for (let i = 0; i < filesToGenerate.length; i++) {
    const fileType = filesToGenerate[i];
    
    // Send progress update (with small delay to ensure SSE connection is established)
    if (clientId) {
      logger.debug('generateAllFiles', 'Before sending progress', { 
        clientId, 
        fileType, 
        current: i + 1, 
        total: filesToGenerate.length 
      });
      
      // Small delay on first file to ensure SSE connection is established
      if (i === 0) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      progressTracker.sendFileProgress(clientId, fileType, i + 1, filesToGenerate.length, `Generating ${fileType}...`);
    }
    
    // Add delay between API calls to avoid rate limiting (except for first file)
    if (i > 0) {
      const delayMs = options.apiDelay || config.delays.apiDelay;
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
    
    logger.debug('generateAllFiles', 'Before generating file', { 
      fileType, 
      completedCount: Object.keys(results).length 
    });
    
    try {
      // Load context from previously generated files
      const context = await loadContext(fileType, results);
      
      logger.info('generateAllFiles', 'Generating file with context', { 
        fileType, 
        contextFiles: Object.keys(context.files || {}) 
      });
      
      // Use chunking for long screenplays/dialogue if scenes are available
      if ((fileType === 'screenplay' || fileType === 'dialogue') && results.scenes) {
        const { extractScenes, generateChunkedContent } = await import('./chunkingService.js');
        const scenes = extractScenes(results.scenes);
        
        if (scenes.length > 0) {
          logger.info('generateAllFiles', 'Using chunking', { 
            fileType, 
            sceneCount: scenes.length 
          });
          
          results[fileType] = await generateChunkedContent(
            fileType,
            input,
            context,
            scenes,
            clientId, // Pass clientId for progress updates
            async (ft, inp, ctx, scene) => {
              // Add delay between scene generations to avoid rate limiting
              if (scene && scene.number > 1) {
                const sceneDelay = options.sceneDelay || config.delays.sceneDelay;
                await new Promise(resolve => setTimeout(resolve, sceneDelay));
              }
              
              // Generate a single scene with scene-specific context
              if (scene) {
                const { buildSceneContextPrompt } = await import('./chunkingService.js');
                const scenePrompt = buildSceneContextPrompt(ft, ctx, scene);
                // Modify input to include scene-specific context
                const sceneInput = `${inp}\n\n${scenePrompt}\n\nScene Details:\n${scene.content}`;
                return await generateMarkdown(ft, sceneInput, false, ctx);
              }
              return await generateMarkdown(ft, inp, false, ctx);
            },
            {
              maxRetries: options.chunkMaxRetries || 2,
              retryDelay: options.chunkRetryDelay || 1000,
              parallelLimit: options.chunkParallelLimit || 1,
              allowParallel: options.allowChunkParallel || false
            }
          );
        } else {
          // No scenes to chunk, generate normally
          results[fileType] = await generateMarkdown(fileType, input, false, context);
        }
      } else {
        // Generate normally for other file types
        results[fileType] = await generateMarkdown(fileType, input, false, context);
      }
      
      logger.info('generateAllFiles', 'File generated successfully', { 
        fileType, 
        contentLength: results[fileType]?.length, 
        hasContext: !!context 
      });
    } catch (error) {
      logger.error('generateAllFiles', 'Error generating file in loop', { 
        fileType, 
        error: error.message, 
        errorType: error.constructor.name 
      });
      results[fileType] = `# Error generating ${fileType}\n\n${error.message}`;
    }
  }
  
  logger.info('generateAllFiles', 'Generation complete', { 
    resultsCount: Object.keys(results).length, 
    fileTypes: filesToGenerate 
  });
  
  // Send completion message
  if (clientId) {
    const completionMessage = stopBeforeScreenplay 
      ? { files: results, message: 'Generation complete (screenplay skipped - use Step-by-Step to generate it separately)' }
      : { files: results };
    progressTracker.sendComplete(clientId, completionMessage);
  }
  
  return results;
}


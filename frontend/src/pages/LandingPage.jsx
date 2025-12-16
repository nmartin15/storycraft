import React from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

export function LandingPage() {
  return (
    <div className="landing-page">
      {/* Navigation */}
      <nav className="landing-nav">
        <div className="nav-content">
          <div className="nav-brand">
            <img src="/logo.svg" alt="StoryCraft" style={{ width: '32px', height: '32px' }} />
            <span style={{ fontSize: '1.5rem', fontWeight: 700, background: 'linear-gradient(135deg, #6366F1, #8B5CF6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>StoryCraft</span>
          </div>
          <Link to="/app" className="nav-cta">Get Started</Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <img src="/logo.svg" alt="StoryCraft" style={{ width: '48px', height: '48px' }} />
            <h1 style={{ fontSize: '2rem', fontWeight: 700, margin: 0, letterSpacing: '-0.02em' }}>StoryCraft</h1>
          </div>
          <h1 className="hero-title">
            Transform Your Story Ideas Into
            <span className="gradient-text"> Professional Screenplays</span>
          </h1>
          <p className="hero-subtitle">
            AI-powered story development that analyzes, refines, and elevates your writing.
            Get professional feedback, conflict analysis, and structured development at every step.
          </p>
          <div className="hero-cta">
            <a href="#pricing" className="cta-primary">View Pricing</a>
            <a href="/app" className="cta-secondary">Try Free</a>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features">
        <div className="container">
          <h2 className="section-title">Professional Story Development</h2>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">🎯</div>
              <h3>Conflict-First Analysis</h3>
              <p>Every file includes mandatory conflict fields. AI analyzes and strengthens your story's tension at every level.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">✍️</div>
              <h3>Iterative Refinement</h3>
              <p>Edit your content inline, then get it reviewed again. AI provides feedback on your changes and suggests improvements.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">📚</div>
              <h3>Complete Story Structure</h3>
              <p>Generate all 7 story files: Idea, Characters, World, Beats, Scenes, Dialogue, and Screenplay.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">💡</div>
              <h3>Professional Feedback</h3>
              <p>Get expert analysis on character depth, conflict strength, structure, pacing, and cinematic potential.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">🔄</div>
              <h3>Quick Start or Step-by-Step</h3>
              <p>Generate all files at once, or work through them one at a time with focused input.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">📝</div>
              <h3>Repo-Ready Markdown</h3>
              <p>All outputs are clean, structured Markdown files you can edit, version control, and export.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="pricing">
        <div className="container">
          <h2 className="section-title">Simple, Transparent Pricing</h2>
          <p className="section-subtitle">Choose the plan that fits your writing workflow</p>
          
          <div className="pricing-grid">
            {/* Free Tier */}
            <div className="pricing-card">
              <div className="pricing-header">
                <h3>Free</h3>
                <div className="price">
                  <span className="price-amount">$0</span>
                  <span className="price-period">/month</span>
                </div>
              </div>
              <ul className="pricing-features">
                <li>10 generations per month</li>
                <li>All 7 file types</li>
                <li>AI analysis & feedback</li>
                <li>Edit & regenerate</li>
                <li>Markdown export</li>
              </ul>
              <a href="/app" className="pricing-button pricing-button-primary">Start Free Trial</a>
            </div>

            {/* Basic Tier */}
            <div className="pricing-card">
              <div className="pricing-badge">Popular</div>
              <div className="pricing-header">
                <h3>Basic</h3>
                <div className="price">
                  <span className="price-amount">$9</span>
                  <span className="price-period">/month</span>
                </div>
              </div>
              <ul className="pricing-features">
                <li>50 generations per month</li>
                <li>All 7 file types</li>
                <li>AI analysis & feedback</li>
                <li>Edit & regenerate</li>
                <li>Markdown export</li>
                <li>~1.5 stories/month</li>
              </ul>
              <a href="/app" className="pricing-button pricing-button-primary">Start Free Trial</a>
            </div>

            {/* Pro Tier */}
            <div className="pricing-card pricing-card-featured">
              <div className="pricing-badge pricing-badge-featured">Best Value</div>
              <div className="pricing-header">
                <h3>Pro</h3>
                <div className="price">
                  <span className="price-amount">$19</span>
                  <span className="price-period">/month</span>
                </div>
                <p className="price-note">10x+ API cost value</p>
              </div>
              <ul className="pricing-features">
                <li>150 generations per month</li>
                <li>All 7 file types</li>
                <li>AI analysis & feedback</li>
                <li>Edit & regenerate</li>
                <li>Markdown export</li>
                <li>~4-5 stories/month</li>
                <li>Priority support</li>
              </ul>
              <a href="/app" className="pricing-button pricing-button-primary">Start Free Trial</a>
            </div>

            {/* Unlimited Tier */}
            <div className="pricing-card">
              <div className="pricing-header">
                <h3>Unlimited</h3>
                <div className="price">
                  <span className="price-amount">$39</span>
                  <span className="price-period">/month</span>
                </div>
              </div>
              <ul className="pricing-features">
                <li>500 generations per month</li>
                <li>All 7 file types</li>
                <li>AI analysis & feedback</li>
                <li>Edit & regenerate</li>
                <li>Markdown export</li>
                <li>~13-15 stories/month</li>
                <li>Priority support</li>
                <li>Usage analytics</li>
              </ul>
              <a href="/app" className="pricing-button pricing-button-primary">Start Free Trial</a>
            </div>
          </div>

          <div className="pricing-note">
            <p>💡 <strong>What's a generation?</strong> Each time you generate or regenerate a file counts as one generation. A complete story with iteration typically uses 26-38 generations.</p>
            <p>All plans include the same AI analysis quality. Higher tiers simply allow more usage per month.</p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="how-it-works">
        <div className="container">
          <h2 className="section-title">How It Works</h2>
          <div className="steps">
            <div className="step">
              <div className="step-number">1</div>
              <h3>Enter Your Story</h3>
              <p>Paste your story ideas, characters, or world details.</p>
            </div>
            <div className="step">
              <div className="step-number">2</div>
              <h3>AI Analysis</h3>
              <p>AI generates structured story files with conflict-embedded content.</p>
            </div>
            <div className="step">
              <div className="step-number">3</div>
              <h3>Edit & Refine</h3>
              <p>Edit inline to add your voice and refine details.</p>
            </div>
            <div className="step">
              <div className="step-number">4</div>
              <h3>Get Reviewed Again</h3>
              <p>Regenerate to get AI feedback on your changes.</p>
            </div>
            <div className="step">
              <div className="step-number">5</div>
              <h3>Export & Use</h3>
              <p>Export as Markdown or continue refining your story.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="container">
          <h2>Ready to Elevate Your Story?</h2>
          <p>Start with 10 free generations. No credit card required.</p>
          <a href="/app" className="cta-large">Get Started Free</a>
        </div>
      </section>
    </div>
  );
}


import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import TimelineView from '../views/TimelineView';

describe('TimelineView High-Craft UI & Anti-AI-Slop Architecture', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const baseStudyPlan = Array.from({ length: 16 }, (_, i) => ({
    week: `Month ${Math.ceil((i + 1) / 4)}: Week ${i + 1}`,
    phase: i < 8 ? 'Phase 1: Foundation' : i < 12 ? 'Phase 2: Sectionals' : 'Phase 3: Mock Marathon',
    quantFocus: 'Arithmetic & Number Systems',
    lrdiFocus: 'Linear & Circular Arrangements',
    varcFocus: 'Reading Comprehension Fundamentals',
    status: i === 0 ? 'In Progress' : 'Not Started',
    completedSubtopics: []
  }));

  const mockState = {
    studyPlan: baseStudyPlan,
    settings: {
      targetExam: 'cat',
      timelineHorizon: '16_weeks',
      aspirantPersona: 'working_professional',
      dailyQuotas: { quant: 18, lrdi: 4, varc: 4 }
    }
  };

  it('renders clean roadmap title and manifesto without decorative bullet chains or cliché corner wording', () => {
    const { container } = render(
      <TimelineView
        state={mockState}
        updateWeekStatus={vi.fn()}
        updateWeekPlan={vi.fn()}
        onWeekClick={vi.fn()}
      />
    );

    // Headline exists
    expect(screen.getByText('THE 16-WEEK ROADMAP')).toBeDefined();

    // Cliché kicker wording and corner tags must be purged
    expect(screen.queryByText(/Syllabus Architecture/i)).toBeNull();
    expect(container.querySelector('.minimal-hero-kicker')).toBeNull();

    // Manifesto contains curriculum count and zero decorative bullet characters
    const manifesto = container.querySelector('.expedition-lead-manifesto');
    expect(manifesto.textContent).toContain('16-Week Curriculum');
    expect(manifesto.textContent).not.toContain('•');
    expect(manifesto.textContent).not.toContain('·');
  });

  it('renders natural week numbering without artificial 01/02 leading zero prefixes', () => {
    const { container } = render(
      <TimelineView
        state={mockState}
        updateWeekStatus={vi.fn()}
        updateWeekPlan={vi.fn()}
        onWeekClick={vi.fn()}
      />
    );

    // Week tags should be Week 1, Week 2, NOT WEEK 01, WEEK 02
    expect(screen.getByText('Week 1')).toBeDefined();
    expect(screen.getByText('Week 2')).toBeDefined();
    expect(screen.queryByText('WEEK 01')).toBeNull();
    expect(screen.queryByText('WEEK 02')).toBeNull();
  });

  it('highlights the current active target week with distinct visual badge', () => {
    const { container } = render(
      <TimelineView
        state={mockState}
        updateWeekStatus={vi.fn()}
        updateWeekPlan={vi.fn()}
        onWeekClick={vi.fn()}
      />
    );

    // Week 1 is In Progress, so it should be marked as current target
    const currentTargetBadge = container.querySelector('.dossier-active-target-badge');
    expect(currentTargetBadge).not.toBeNull();
    expect(currentTargetBadge.textContent).toBe('Current Target');

    const currentCard = container.querySelector('.dossier-card.is-current-target');
    expect(currentCard).not.toBeNull();
  });

  it('renders search input with accessible properties and expandable width', () => {
    const { container } = render(
      <TimelineView
        state={mockState}
        updateWeekStatus={vi.fn()}
        updateWeekPlan={vi.fn()}
        onWeekClick={vi.fn()}
      />
    );

    const searchInput = container.querySelector('.expedition-search-input');
    expect(searchInput).not.toBeNull();
    expect(searchInput.getAttribute('placeholder')).toBe('Search concepts or topics...');

    const searchBox = container.querySelector('.expedition-search-box');
    expect(searchBox).not.toBeNull();

    const viewButtons = container.querySelectorAll('.expedition-view-btn');
    expect(viewButtons.length).toBe(3);
    expect(viewButtons[0].textContent).toContain('Cards');
    expect(viewButtons[1].textContent).toContain('Roadmap');
    expect(viewButtons[2].textContent).toContain('Matrix');
  });
});

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SettingsView from '../views/SettingsView';

describe('LMS & CRM Tabbed Settings Architecture Suite', () => {
  it('renders modern LMS/CRM segmented tab navigation with distinct pillar sections', () => {
    render(<SettingsView />);

    // Verify all 4 tab buttons are rendered in the navigation bar
    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBe(4);
    expect(screen.getByRole('tab', { name: /Appearance & Display/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /Target Exam & Schedule/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /Cloud & Sync/i })).toBeDefined();
    expect(screen.getByRole('tab', { name: /Danger Zone/i })).toBeDefined();

    // Default tab is Appearance & Display
    expect(screen.getByText('Interface Theme & Environment')).toBeDefined();
    expect(screen.getByText('Typography Studio & UI Scaling')).toBeDefined();
  });

  it('renders distinctive font specimen cards with genre classifications in Typography Studio', () => {
    render(<SettingsView />);

    // Check distinct font labels and specimens
    expect(screen.getAllByText('Plus Jakarta Sans').length).toBeGreaterThan(0);
    expect(screen.getByText('Aa 01')).toBeDefined();
    expect(screen.getByText('Modern Neo-Grotesk')).toBeDefined();

    expect(screen.getByText('Outfit')).toBeDefined();
    expect(screen.getByText('Gg 02')).toBeDefined();
    expect(screen.getByText('Editorial Geometric')).toBeDefined();

    expect(screen.getByText('Inter')).toBeDefined();
    expect(screen.getByText('Rx 03')).toBeDefined();
    expect(screen.getByText('High-Density Interface')).toBeDefined();

    expect(screen.getByText('Space Grotesk')).toBeDefined();
    expect(screen.getByText('Kk 04')).toBeDefined();
    expect(screen.getByText('Brutalist Tech')).toBeDefined();

    expect(screen.getByText('Sora')).toBeDefined();
    expect(screen.getByText('Qq 05')).toBeDefined();
    expect(screen.getByText('Precision Curved')).toBeDefined();

    expect(screen.getByText('JetBrains Mono')).toBeDefined();
    expect(screen.getByText('0O 06')).toBeDefined();
    expect(screen.getByText('Tabular Monospace')).toBeDefined();
  });

  it('switches between LMS/CRM setting tabs and renders dedicated pillar panels', () => {
    const onSelectTheme = vi.fn();
    render(<SettingsView currentTheme="dark" onSelectTheme={onSelectTheme} targetExam="cat" />);

    // Theme select in Appearance tab
    const neonCard = screen.getAllByText('Neon Orchid')[0];
    fireEvent.click(neonCard);
    expect(onSelectTheme).toHaveBeenCalledWith('neon-orchid');

    // Switch to Target Exam & Schedule tab
    const schedTab = screen.getByRole('tab', { name: /Target Exam & Schedule/i });
    fireEvent.click(schedTab);
    expect(screen.getByText('Active Preparation Target')).toBeDefined();
    expect(screen.getByText('Working Professional')).toBeDefined();
    expect(screen.getByText('Student / College Aspirant')).toBeDefined();

    // Switch to Cloud & Sync tab
    const cloudTab = screen.getByRole('tab', { name: /Cloud & Sync/i });
    fireEvent.click(cloudTab);
    expect(screen.getByText('Encrypted Snapshot Backup')).toBeDefined();
    expect(screen.getByText('Cross-Device Cloud Sync')).toBeDefined();

    // Switch to Danger Zone tab
    const dangerTab = screen.getByRole('tab', { name: /Danger Zone/i });
    fireEvent.click(dangerTab);
    expect(screen.getByText('Reset Preparation Progress')).toBeDefined();
    expect(screen.getByText('Reset All Progress')).toBeDefined();
  });
});

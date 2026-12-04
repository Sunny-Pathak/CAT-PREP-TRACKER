import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import gsap from 'gsap';
import Flip from 'gsap/Flip';
import { useGSAP } from '@gsap/react';
import NumberFlow from '@number-flow/react';

gsap.registerPlugin(useGSAP, Flip);
import { 
  signUpUser, 
  logInUser, 
  logOutUser, 
  signInWithGoogle
} from '../../utils/firebase';
import AvatarRenderer from '../ui/AvatarRenderer';
import { Icons } from '../ui/AspirantIcons';
import ThemedDatePicker from '../ui/ThemedDatePicker';
import { playSoftZenChime } from '../../utils/audioUtils';
import { tactileClick } from '../../utils/gsapAnimations';
import EncryptedBackupModal from '../modals/EncryptedBackupModal';
import { 
  getActiveExamConfig, 
  TIMELINE_HORIZONS, 
  getAdjustedDailyQuotas 
} from '../../config/examConfig';

export default function SettingsView({
  user,
  userProfile,
  onAuthSuccess,
  startDate = "",
  onUpdateStartDate,
  onExport,
  onImport,
  onReset,
  fileInputRef,
  currentTheme = 'dark',
  onSelectTheme = () => {},
  unlockedThemes: _unlockedThemes = [],
  onOpenRedeemModal: _onOpenRedeemModal = () => {},
  onThemeUnlocked: _onThemeUnlocked = () => {},
  targetExam = 'cat',
  onSelectTargetExam: _onSelectTargetExam = () => {},
  onOpenOnboarding = () => {},
  showTopBarThemeSwitch: _showTopBarThemeSwitch = false,
  onToggleTopBarThemeSwitch: _onToggleTopBarThemeSwitch = () => {},
  onOpenDataAuditModal = () => {},
  onOpenTerms = () => {},
  onTriggerCheckUpdate = null,
  syncStatus: _syncStatus = 'saved',
  lastSyncedTimeStr: _lastSyncedTimeStr = '',
  hasUnsyncedCloudChanges: _hasUnsyncedCloudChanges = false,
  onTriggerManualSync = async () => {},
  onExportEncrypted,
  onImportEncrypted,
  quotaRolloverMode = 'strict',
  onSelectQuotaRolloverMode = () => {},
  timelineHorizon: propTimelineHorizon,
  aspirantPersona: propAspirantPersona,
  dailyHoursGoal: propDailyHoursGoal,
  activityHours: _propActivityHours,
  onUpdateStudyCalibration = () => {},
  initialTab = 'appearance'
}) {
  // LMS/CRM Segmented Navigation Tab State
  const [activeSettingsTab, setActiveSettingsTab] = useState(initialTab);

  // Auth Form State
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showEmailAuth, setShowEmailAuth] = useState(false);

  // Font Selection State
  const [selectedFont, setSelectedFont] = useState(() => {
    return localStorage.getItem('catalyze_font_choice') || localStorage.getItem('aspiranto_font_choice') || 'Plus Jakarta Sans';
  });

  // Font Size Scaling State (90%, 100%, 110%, 120%)
  const [fontScale, setFontScale] = useState(() => {
    return localStorage.getItem('catalyze_font_scale') || localStorage.getItem('aspiranto_font_scale') || '100';
  });

  // Font Boldness Boost State
  const [boldBoost, setBoldBoost] = useState(() => {
    return (localStorage.getItem('catalyze_bold_boost') || localStorage.getItem('aspiranto_bold_boost')) === 'true';
  });

  // Aspirant Persona State (Working Professional vs College Student)
  const [selectedPersona, setSelectedPersona] = useState(() => {
    return propAspirantPersona || (typeof window !== 'undefined' && localStorage.getItem('catalyze_aspirant_persona')) || 'college_student';
  });

  // Timeline Horizon State (3 Months, 16 Weeks, 6 Months, 1 Year)
  const [timelineHorizon, setTimelineHorizon] = useState(() => {
    return propTimelineHorizon || (typeof window !== 'undefined' && localStorage.getItem('catalyze_timeline_horizon')) || '16_weeks';
  });

  // Daily Study Hours Goal Parameter
  const [targetDailyHours, setTargetDailyHours] = useState(() => {
    return Number(propDailyHoursGoal) || (typeof window !== 'undefined' && Number(localStorage.getItem('catalyze_daily_hours_goal'))) || 4.0;
  });

  // Zero-Knowledge Encrypted Backup Modal State
  const [isEncryptedModalOpen, setIsEncryptedModalOpen] = useState(false);
  const [encryptedModalMode, setEncryptedModalMode] = useState('export');
  const [selectedEncryptedFile, setSelectedEncryptedFile] = useState(null);
  const encryptedFileInputRef = useRef(null);

  // App Update Check State
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusMsg, setUpdateStatusMsg] = useState(null);

  // Ripple Bloom effect on theme switch
  const [rippleEffect, setRippleEffect] = useState(null);

  const handleCheckUpdateClick = async () => {
    setCheckingUpdate(true);
    setUpdateStatusMsg(null);
    try {
      if (onTriggerCheckUpdate) {
        const update = await onTriggerCheckUpdate();
        if (update && update.version) {
          setUpdateStatusMsg({
            type: 'success',
            text: `Update v${update.version} found! Update prompt displayed.`
          });
        } else {
          setUpdateStatusMsg({
            type: 'info',
            text: `CATalyze is running the latest build (v1.1.0).`
          });
        }
      } else {
        setUpdateStatusMsg({
          type: 'info',
          text: `CATalyze is running version v1.1.0.`
        });
      }
    } catch {
      setUpdateStatusMsg({
        type: 'error',
        text: 'Unable to check for updates. Please check connection.'
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  // Dynamic Activity Breakdown Computation
  const activityBreakdown = useMemo(() => {
    const isWorkingPro = selectedPersona === 'working_professional';
    const activityDistribution = isWorkingPro
      ? { concept: 0.25, analysis: 0.20 }
      : { concept: 0.35, analysis: 0.20 };

    const conceptHrs = Number((targetDailyHours * activityDistribution.concept).toFixed(1));
    const analysisHrs = Number((targetDailyHours * activityDistribution.analysis).toFixed(1));
    const practiceHrs = Number((targetDailyHours - conceptHrs - analysisHrs).toFixed(1));

    return {
      concept: conceptHrs,
      practice: practiceHrs,
      analysis: analysisHrs
    };
  }, [targetDailyHours, selectedPersona]);

  const handleSelectPersona = (pId) => {
    setSelectedPersona(pId);
    const quotas = getAdjustedDailyQuotas(targetExam, timelineHorizon, pId);
    setTargetDailyHours(quotas.dailyHours);
    try {
      localStorage.setItem('catalyze_aspirant_persona', pId);
      localStorage.setItem('catalyze_daily_hours_goal', String(quotas.dailyHours));
      localStorage.setItem('catalyze_activity_hours', JSON.stringify(quotas.activityHours));
      playSoftZenChime(0.18);
    } catch {
      // Audio fallback
    }

    onUpdateStudyCalibration({
      timelineHorizon,
      aspirantPersona: pId,
      dailyHoursGoal: quotas.dailyHours,
      activityHours: quotas.activityHours,
      dailyQuotas: { quant: quotas.quant, lrdi: quotas.lrdi, varc: quotas.varc }
    });
  };

  const handleSelectTimeline = (hId) => {
    setTimelineHorizon(hId);
    const quotas = getAdjustedDailyQuotas(targetExam, hId, selectedPersona);
    setTargetDailyHours(quotas.dailyHours);
    try {
      localStorage.setItem('catalyze_timeline_horizon', hId);
      localStorage.setItem('catalyze_daily_hours_goal', String(quotas.dailyHours));
      localStorage.setItem('catalyze_activity_hours', JSON.stringify(quotas.activityHours));
      playSoftZenChime(0.15);
    } catch {
      // Audio fallback
    }

    onUpdateStudyCalibration({
      timelineHorizon: hId,
      aspirantPersona: selectedPersona,
      dailyHoursGoal: quotas.dailyHours,
      activityHours: quotas.activityHours,
      dailyQuotas: { quant: quotas.quant, lrdi: quotas.lrdi, varc: quotas.varc }
    });
  };

  const handleAdjustHours = (delta) => {
    const nextHours = Math.max(1.5, Math.min(10.0, Number((targetDailyHours + delta).toFixed(1))));
    setTargetDailyHours(nextHours);

    const isWorkingPro = selectedPersona === 'working_professional';
    const activityDistribution = isWorkingPro
      ? { concept: 0.25, analysis: 0.20 }
      : { concept: 0.35, analysis: 0.20 };

    const conceptHrs = Number((nextHours * activityDistribution.concept).toFixed(1));
    const analysisHrs = Number((nextHours * activityDistribution.analysis).toFixed(1));
    const practiceHrs = Number((nextHours - conceptHrs - analysisHrs).toFixed(1));

    const updatedActivityHours = {
      concept: conceptHrs,
      practice: practiceHrs,
      analysis: analysisHrs
    };

    try {
      localStorage.setItem('catalyze_daily_hours_goal', String(nextHours));
      localStorage.setItem('catalyze_activity_hours', JSON.stringify(updatedActivityHours));
      playSoftZenChime(0.12);
    } catch {
      // Audio fallback
    }

    onUpdateStudyCalibration({
      timelineHorizon,
      aspirantPersona: selectedPersona,
      dailyHoursGoal: nextHours,
      activityHours: updatedActivityHours
    });
  };

  const handleThemeSelect = (e, themeId, rippleColor) => {
    tactileClick(e);
    const rect = e?.currentTarget?.getBoundingClientRect();
    if (rect) {
      const x = e.clientX || (rect.left + rect.width / 2);
      const y = e.clientY || (rect.top + rect.height / 2);
      setRippleEffect({ x, y, color: rippleColor });
      setTimeout(() => setRippleEffect(null), 550);
    }
    onSelectTheme(themeId);
    try {
      playSoftZenChime(0.18);
    } catch {
      // Audio fallback
    }
  };

  const profName = userProfile?.displayName || user?.displayName || 'CAT Aspirant';
  const profAvatar = userProfile?.avatar || '';
  const profAvatarBg = userProfile?.avatarBg || '#8b5cf6';

  const FONTS = [
    { 
      id: 'Plus Jakarta Sans', 
      label: 'Plus Jakarta Sans',
      genre: 'Modern Neo-Grotesk',
      specimen: 'Aa 01',
      desc: 'Clean geometric rhythm & high UI clarity'
    },
    { 
      id: 'Outfit', 
      label: 'Outfit',
      genre: 'Editorial Geometric',
      specimen: 'Gg 02',
      desc: 'Warm circular bowls & bold headline energy'
    },
    { 
      id: 'Inter', 
      label: 'Inter',
      genre: 'High-Density Interface',
      specimen: 'Rx 03',
      desc: 'Ultra-neutral Swiss precision & micro-legibility'
    },
    { 
      id: 'Space Grotesk', 
      label: 'Space Grotesk',
      genre: 'Brutalist Tech',
      specimen: 'Kk 04',
      desc: 'Deep ink traps & expressive geometric terminals'
    },
    { 
      id: 'Sora', 
      label: 'Sora',
      genre: 'Precision Curved',
      specimen: 'Qq 05',
      desc: 'Wide-stance clarity & modern digital curvature'
    },
    { 
      id: 'JetBrains Mono', 
      label: 'JetBrains Mono',
      genre: 'Tabular Monospace',
      specimen: '0O 06',
      desc: 'Fixed-pitch developer font with slashed zeros'
    }
  ];

  const specimenContentRef = useRef(null);
  const containerRef = useRef(null);
  const headlineInnerRef = useRef(null);
  const tabBarRef = useRef(null);
  const flipStateRef = useRef(null);

  const handleSettingsTabSwitch = (e, nextTab) => {
    tactileClick(e);
    if (nextTab === activeSettingsTab) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
      tabBarRef.current
    ) {
      const pill = tabBarRef.current.querySelector('.settings-tab-indicator');
      if (pill) {
        flipStateRef.current = Flip.getState(pill);
      }
    }
    setActiveSettingsTab(nextTab);
  };

  // M1 Masked Razor-Slit Headline Entrance + Reduced Motion safety
  useGSAP(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (headlineInnerRef.current) {
        gsap.fromTo(
          headlineInnerRef.current,
          { yPercent: 110, rotateZ: 1.5 },
          { yPercent: 0, rotateZ: 0, duration: 0.78, ease: 'expo.out', clearProps: 'transform' }
        );
      }
    });
    return () => mm.revert();
  }, { scope: containerRef });

  // M4 Fluid GSAP Flip Tab Indicator Pill
  useLayoutEffect(() => {
    if (!flipStateRef.current || !tabBarRef.current) return;
    const nextPill = tabBarRef.current.querySelector('.settings-tab-indicator');
    const state = flipStateRef.current;
    flipStateRef.current = null;
    if (nextPill) {
      Flip.from(state, {
        targets: nextPill,
        duration: 0.34,
        ease: 'expo.out',
        absolute: true,
        prune: true
      });
    }
  }, [activeSettingsTab]);

  // Ledger Row Stagger on Tab Switch
  useGSAP(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const items = containerRef.current?.querySelectorAll('[data-ledger-item]');
      if (items && items.length > 0) {
        gsap.fromTo(
          items,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.24, stagger: 0.035, ease: 'expo.out', overwrite: 'auto', clearProps: 'transform,opacity' }
        );
      }
    });
    return () => mm.revert();
  }, { scope: containerRef, dependencies: [activeSettingsTab] });

  const handleFontChange = (fontFamily) => {
    if (fontFamily === selectedFont) return;
    try {
      playSoftZenChime(0.14);
    } catch {
      // Audio fallback
    }

    setSelectedFont(fontFamily);
    localStorage.setItem('catalyze_font_choice', fontFamily);
    document.documentElement.style.setProperty('--font-sans', `'${fontFamily}', -apple-system, BlinkMacSystemFont, sans-serif`);
    document.documentElement.style.setProperty('--font-display', `'${fontFamily}', -apple-system, BlinkMacSystemFont, sans-serif`);
    document.body.style.fontFamily = `'${fontFamily}', -apple-system, BlinkMacSystemFont, sans-serif`;

    if (specimenContentRef.current) {
      gsap.fromTo(
        specimenContentRef.current,
        { opacity: 0.65, letterSpacing: '0.015em' },
        { opacity: 1, letterSpacing: 'normal', duration: 0.24, ease: 'power2.out', clearProps: 'opacity,letterSpacing' }
      );
    }
  };

  const zoomTweenRef = useRef(null);
  const zoomProxyRef = useRef({
    scale: parseFloat(document.documentElement.style.zoom) || Number(fontScale) / 100 || 1
  });

  useEffect(() => {
    return () => {
      if (zoomTweenRef.current) {
        zoomTweenRef.current.kill();
      }
    };
  }, []);

  const handleScaleChange = (scaleVal, immediate = false) => {
    try {
      playSoftZenChime(0.12);
    } catch {
      // Audio fallback
    }

    setFontScale(scaleVal);
    localStorage.setItem('catalyze_font_scale', scaleVal);
    const targetRatio = Number(scaleVal) / 100;

    if (immediate) {
      if (zoomTweenRef.current) zoomTweenRef.current.kill();
      zoomProxyRef.current.scale = targetRatio;
      document.documentElement.style.setProperty('--ui-scale', targetRatio);
      document.documentElement.style.zoom = targetRatio;
      document.documentElement.style.setProperty('--ui-font-scale', targetRatio);
      document.documentElement.style.fontSize = `${14 * targetRatio}px`;
      window.dispatchEvent(new CustomEvent('catalyze_scale_change', { detail: { ratio: targetRatio } }));
      return;
    }

    if (zoomTweenRef.current) {
      zoomTweenRef.current.kill();
    }

    const currentZoom = parseFloat(document.documentElement.style.zoom) || zoomProxyRef.current.scale || 1;
    zoomProxyRef.current.scale = currentZoom;

    zoomTweenRef.current = gsap.to(zoomProxyRef.current, {
      scale: targetRatio,
      duration: 0.28,
      ease: 'power2.out',
      onUpdate: () => {
        const val = zoomProxyRef.current.scale;
        document.documentElement.style.zoom = val;
        document.documentElement.style.setProperty('--ui-scale', val);
        document.documentElement.style.setProperty('--ui-font-scale', val);
        document.documentElement.style.fontSize = `${14 * val}px`;
      },
      onComplete: () => {
        document.documentElement.style.zoom = targetRatio;
        document.documentElement.style.setProperty('--ui-scale', targetRatio);
        document.documentElement.style.setProperty('--ui-font-scale', targetRatio);
        document.documentElement.style.fontSize = `${14 * targetRatio}px`;
        window.dispatchEvent(new CustomEvent('catalyze_scale_change', { detail: { ratio: targetRatio } }));
      }
    });
  };

  const handleBoldBoostToggle = (e) => {
    const isChecked = typeof e?.target?.checked === 'boolean' ? e.target.checked : !boldBoost;
    setBoldBoost(isChecked);
    localStorage.setItem('catalyze_bold_boost', isChecked ? 'true' : 'false');
    document.documentElement.classList.toggle('ui-bold-boost', isChecked);
  };

  const handleResetAppearanceDefaults = () => {
    onSelectTheme('dark');
    handleFontChange('Plus Jakarta Sans');
    handleScaleChange('100');
    if (boldBoost) {
      setBoldBoost(false);
      localStorage.setItem('catalyze_bold_boost', 'false');
      document.documentElement.classList.remove('ui-bold-boost');
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setLoading(true);

    try {
      if (isSignUp) {
        const u = await signUpUser(email, password, displayName || profName);
        onAuthSuccess(u);
        setAuthSuccess("Account successfully created and cloud synced!");
      } else {
        const u = await logInUser(email, password);
        onAuthSuccess(u);
        setAuthSuccess("Successfully logged in! Your preparation data is synced.");
      }
      setEmail('');
      setPassword('');
      setDisplayName('');
    } catch (err) {
      setAuthError(err.message || "Authentication error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError('');
    setAuthSuccess('');
    setLoading(true);
    try {
      const u = await signInWithGoogle();
      onAuthSuccess(u);
      setAuthSuccess("Successfully connected with Google! Your preparation data is synced.");
    } catch (err) {
      if (!err.message?.includes('popup-closed-by-user')) {
        setAuthError(err.message || "Google sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogOut = async () => {
    try {
      await logOutUser();
      onAuthSuccess(null);
      setAuthSuccess("Successfully signed out. Local data preserved.");
    } catch (err) {
      setAuthError(err.message || "Failed to sign out.");
    }
  };

  // Calculate days elapsed from start date
  const getDaysElapsed = () => {
    if (!startDate) return null;
    try {
      const start = new Date(startDate);
      const now = new Date();
      const diff = Math.floor((now - start) / (1000 * 60 * 60 * 24));
      return diff >= 0 ? diff : 0;
    } catch {
      return null;
    }
  };

  const daysElapsed = getDaysElapsed();
  const activeExam = getActiveExamConfig(targetExam);
  const activeHorizon = TIMELINE_HORIZONS.find((h) => h.id === timelineHorizon) || TIMELINE_HORIZONS[1];

  return (
    <div 
      ref={containerRef}
      className="settings-command-container"
      style={{
        width: '100%',
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        padding: '0 0 80px 0'
      }}
    >
      {/* Ripple Bloom effect on theme switch */}
      {rippleEffect && (
        <div 
          className="theme-switch-ripple-portal"
          style={{
            '--ripple-x': `${rippleEffect.x}px`,
            '--ripple-y': `${rippleEffect.y}px`,
            '--ripple-color': rippleEffect.color
          }}
        />
      )}

      {/* Editorial Header Strip with Masked Razor-Slit Entrance (M1) */}
      <div className="settings-minimal-header-strip">
        <h1 className="settings-hero-headline minimal-headline" style={{ overflow: 'hidden' }}>
          <span ref={headlineInnerRef} className="block" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
            SETTINGS <span className="minimal-headline-italic" style={{ color: 'rgba(248, 250, 252, 0.72)', textShadow: 'none', fontWeight: 400 }}>&amp; Preferences</span>
          </span>
        </h1>
      </div>

      {/* LMS / CRM Segmented Category Navigation Bar with GSAP Flip Pill (M4) */}
      <div ref={tabBarRef} className="settings-category-nav-bar has-gsap-pill" role="tablist">
        <button
          type="button"
          role="tab"
          id="tab-appearance"
          data-tab-id="appearance"
          aria-selected={activeSettingsTab === 'appearance'}
          aria-controls="section-appearance"
          className={`category-nav-btn ${activeSettingsTab === 'appearance' ? 'active' : ''}`}
          onClick={(e) => handleSettingsTabSwitch(e, 'appearance')}
        >
          {activeSettingsTab === 'appearance' && (
            <span data-flip-id="settings-tab-pill" className="settings-tab-indicator" aria-hidden="true" />
          )}
          <Icons.Palette size={14} />
          <span>Appearance &amp; Display</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-schedule"
          data-tab-id="schedule"
          aria-selected={activeSettingsTab === 'schedule'}
          aria-controls="section-schedule"
          className={`category-nav-btn ${activeSettingsTab === 'schedule' ? 'active' : ''}`}
          onClick={(e) => handleSettingsTabSwitch(e, 'schedule')}
        >
          {activeSettingsTab === 'schedule' && (
            <span data-flip-id="settings-tab-pill" className="settings-tab-indicator" aria-hidden="true" />
          )}
          <Icons.Calendar size={14} />
          <span>Target Exam &amp; Schedule</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-cloud"
          data-tab-id="cloud"
          aria-selected={activeSettingsTab === 'cloud'}
          aria-controls="section-cloud"
          className={`category-nav-btn ${activeSettingsTab === 'cloud' ? 'active' : ''}`}
          onClick={(e) => handleSettingsTabSwitch(e, 'cloud')}
        >
          {activeSettingsTab === 'cloud' && (
            <span data-flip-id="settings-tab-pill" className="settings-tab-indicator" aria-hidden="true" />
          )}
          <Icons.Cloud size={14} />
          <span>Cloud &amp; Sync</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-danger"
          data-tab-id="danger"
          aria-selected={activeSettingsTab === 'danger'}
          aria-controls="section-danger"
          className={`category-nav-btn danger-tab ${activeSettingsTab === 'danger' ? 'active' : ''}`}
          onClick={(e) => handleSettingsTabSwitch(e, 'danger')}
        >
          {activeSettingsTab === 'danger' && (
            <span data-flip-id="settings-tab-pill" className="settings-tab-indicator" aria-hidden="true" />
          )}
          <Icons.AlertTriangle size={14} />
          <span>Danger Zone</span>
        </button>
      </div>

      {/* Global Alerts */}
      {authSuccess && (
        <div className="settings-global-alert success animate-fade-in">
          <Icons.Check size={15} color="#34d399" />
          <span>{authSuccess}</span>
        </div>
      )}
      {authError && (
        <div className="settings-global-alert error animate-fade-in">
          <Icons.Close size={15} />
          <span>{authError}</span>
        </div>
      )}

      {/* ========================================================
          PILLAR 1: APPEARANCE & DISPLAY
         ======================================================== */}
      {activeSettingsTab === 'appearance' && (
      <section id="section-appearance" role="tabpanel" aria-labelledby="tab-appearance" style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
        {/* Grouped Surface: Appearance Settings */}
        <div className="settings-ledger-surface">
          {/* Row 1: Interface Theme & Environment with Reset Defaults utility action */}
          <div data-ledger-item style={{
            padding: '18px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                Interface Theme &amp; Environment
              </span>

              <button
                type="button"
                onClick={handleResetAppearanceDefaults}
                className="minimal-btn-secondary settings-focus-ring"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px',
                  fontSize: '11.5px',
                  fontWeight: 600
                }}
                title="Reset appearance and typography to defaults"
              >
                <Icons.RotateCcw size={12} />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: '12px',
              width: '100%'
            }}>
              {/* Theme 1: Catalyze Obsidian Dark */}
              <button
                type="button"
                className="settings-focus-ring settings-tip-anchor"
                data-tip="High-contrast deep black with silk violet dither depth"
                title="High-contrast deep black with silk violet dither depth"
                aria-pressed={currentTheme === 'dark'}
                onClick={(e) => handleThemeSelect(e, 'dark', '#a855f7')}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  padding: '14px 18px',
                  minHeight: '60px',
                  borderRadius: '10px',
                  background: currentTheme === 'dark' ? 'linear-gradient(145deg, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0.05) 100%)' : 'rgba(255, 255, 255, 0.025)',
                  border: currentTheme === 'dark' ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: currentTheme === 'dark' ? '0 6px 20px rgba(139, 92, 246, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.15)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '28px',
                    height: '28px',
                    flexShrink: 0,
                    borderRadius: '7px',
                    background: '#09090b',
                    border: currentTheme === 'dark' ? '1.5px solid var(--accent-secondary, #c084fc)' : '1px solid rgba(255, 255, 255, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <Icons.Moon size={14} color={currentTheme === 'dark' ? 'var(--accent-secondary, #c084fc)' : '#94a3b8'} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: currentTheme === 'dark' ? '#ffffff' : '#e2e8f0' }}>
                      Catalyze Obsidian Dark
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} aria-hidden="true">
                      {['#09090b', '#12101a', '#8b5cf6', '#c084fc'].map((hex) => (
                        <span key={hex} style={{ width: '12px', height: '5px', borderRadius: '999px', background: hex, border: '1px solid rgba(255,255,255,0.14)' }} />
                      ))}
                    </div>
                  </div>
                </div>
                <span style={{
                  flexShrink: 0,
                  fontSize: '10.5px',
                  color: currentTheme === 'dark' ? 'var(--accent-secondary, #c084fc)' : '#cbd5e1',
                  background: currentTheme === 'dark' ? 'rgba(139, 92, 246, 0.18)' : 'rgba(255, 255, 255, 0.05)',
                  border: currentTheme === 'dark' ? '1px solid rgba(168, 85, 247, 0.35)' : '1px solid rgba(255, 255, 255, 0.1)',
                  padding: '3px 9px',
                  borderRadius: '5px',
                  fontWeight: 700
                }}>
                  {currentTheme === 'dark' ? 'Active' : 'Select'}
                </span>
              </button>

              {/* Theme 2: Neon Orchid */}
              <button
                type="button"
                className="settings-focus-ring settings-tip-anchor"
                data-tip="Retro space indigo, purple, and vivid rose pink"
                title="Retro space indigo, purple, and vivid rose pink"
                aria-pressed={currentTheme === 'neon-orchid'}
                onClick={(e) => handleThemeSelect(e, 'neon-orchid', '#ff70bf')}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  padding: '14px 18px',
                  minHeight: '60px',
                  borderRadius: '10px',
                  background: currentTheme === 'neon-orchid' ? 'linear-gradient(145deg, rgba(255, 112, 191, 0.16) 0%, rgba(255, 112, 191, 0.05) 100%)' : 'rgba(255, 255, 255, 0.025)',
                  border: currentTheme === 'neon-orchid' ? '1.5px solid rgba(255, 112, 191, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: currentTheme === 'neon-orchid' ? '0 6px 20px rgba(255, 112, 191, 0.18)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '28px',
                    height: '28px',
                    flexShrink: 0,
                    borderRadius: '7px',
                    background: '#2e1065',
                    border: currentTheme === 'neon-orchid' ? '1.5px solid #ff70bf' : '1px solid rgba(255, 255, 255, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <Icons.Sparkles size={14} color="#ff70bf" />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: currentTheme === 'neon-orchid' ? '#ff70bf' : '#e2e8f0' }}>
                      Neon Orchid
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} aria-hidden="true">
                      {['#0f0722', '#2e1065', '#a855f7', '#ff70bf'].map((hex) => (
                        <span key={hex} style={{ width: '12px', height: '5px', borderRadius: '999px', background: hex, border: '1px solid rgba(255,255,255,0.14)' }} />
                      ))}
                    </div>
                  </div>
                </div>
                <span style={{
                  flexShrink: 0,
                  fontSize: '10.5px',
                  color: currentTheme === 'neon-orchid' ? '#ff70bf' : '#cbd5e1',
                  background: currentTheme === 'neon-orchid' ? 'rgba(255, 112, 191, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                  border: currentTheme === 'neon-orchid' ? '1px solid rgba(255, 112, 191, 0.3)' : '1px solid rgba(255, 255, 255, 0.1)',
                  padding: '3px 9px',
                  borderRadius: '5px',
                  fontWeight: 700
                }}>
                  {currentTheme === 'neon-orchid' ? 'Active' : 'Select'}
                </span>
              </button>
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Typography Studio & UI Scaling Header */}
          <div data-ledger-item style={{
            padding: '16px 22px 2px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px'
          }}>
            <span style={{
              fontSize: '14px',
              fontWeight: 700,
              color: '#f8fafc',
              letterSpacing: '-0.01em'
            }}>
              Typography Studio &amp; UI Scaling
            </span>
          </div>

          {/* Two-Column Studio Layout across 100% width */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))',
            gap: '20px',
            padding: '14px 22px 22px 22px',
            width: '100%'
          }}>
            {/* Column 1: Interface Font Family */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
                  Interface Font Family
                </span>
              </div>

              {/* 6 Font Cards Grid: Clean 3x2 / 2x3 / 1-col with hover tooltip */}
              <div className="settings-fonts-grid">
                {FONTS.map((f) => {
                  const isSelected = selectedFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className="settings-focus-ring settings-tip-anchor"
                      data-tip={f.desc}
                      title={f.desc}
                      aria-pressed={isSelected}
                      onClick={() => handleFontChange(f.id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: '14px 14px',
                        background: isSelected 
                          ? 'linear-gradient(145deg, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0.05) 100%)' 
                          : 'rgba(255, 255, 255, 0.025)',
                        border: isSelected 
                          ? '1.5px solid rgba(168, 85, 247, 0.65)' 
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                        boxShadow: isSelected 
                          ? '0 6px 18px rgba(139, 92, 246, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.15)' 
                          : 'none',
                        transition: 'background 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', width: '100%' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 700, color: isSelected ? '#ffffff' : '#cbd5e1', fontFamily: f.id, flex: 1, minWidth: 0, lineHeight: 1.25 }}>
                          {f.label}
                        </span>
                        {isSelected && (
                          <span style={{ color: 'var(--accent-secondary, #c084fc)', flexShrink: 0, display: 'inline-flex' }}>
                            <Icons.Check size={12} />
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', width: '100%' }}>
                        <span style={{
                          fontSize: '22px',
                          lineHeight: 1.05,
                          fontWeight: 700,
                          fontFamily: f.id,
                          color: isSelected ? 'var(--accent-secondary, #c084fc)' : '#f8fafc',
                          letterSpacing: '-0.02em'
                        }}>
                          {f.specimen}
                        </span>
                        <span style={{
                          fontSize: '9.5px',
                          fontWeight: 600,
                          letterSpacing: '0.03em',
                          textTransform: 'uppercase',
                          color: isSelected ? 'rgba(192, 132, 252, 0.9)' : '#94a3b8',
                          lineHeight: 1.25
                        }}>
                          {f.genre}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column 2: UI Scaling & Legibility + Live Reading Specimen */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Zoom Scale */}
              <div style={{
                padding: '14px 16px',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
                    UI Scaling &amp; Legibility
                  </span>
                  <span style={{ fontSize: '11px', color: '#cbd5e1', background: 'rgba(255, 255, 255, 0.06)', padding: '1px 8px', borderRadius: '4px', fontWeight: 600 }}>
                    {fontScale}% Scale
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                  {[
                    { val: '90', label: '90%' },
                    { val: '100', label: '100%' },
                    { val: '110', label: '110%' },
                    { val: '120', label: '120%' }
                  ].map(s => {
                    const isSel = fontScale === s.val;
                    return (
                      <button
                        key={s.val}
                        type="button"
                        className="settings-focus-ring"
                        aria-pressed={isSel}
                        onClick={() => handleScaleChange(s.val)}
                        style={{
                          padding: '9px 10px',
                          minHeight: '44px',
                          background: isSel ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.28) 0%, rgba(139, 92, 246, 0.12) 100%)' : 'rgba(255, 255, 255, 0.03)',
                          border: isSel ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: '6px',
                          color: isSel ? '#ffffff' : '#94a3b8',
                          fontSize: '12px',
                          fontWeight: isSel ? 700 : 500,
                          fontVariantNumeric: 'tabular-nums',
                          cursor: 'pointer',
                          transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease'
                        }}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>

                {/* Bold Text Boost Toggle */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  paddingTop: '10px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.05)'
                }}>
                  <span
                    className="settings-tip-anchor"
                    data-tip="Increases interface font weight for sharper legibility on dark surfaces."
                    title="Increases interface font weight for sharper legibility on dark surfaces."
                    style={{ fontSize: '13px', fontWeight: 600, color: '#f1f5f9', cursor: 'help' }}
                  >
                    Bold Text Boost
                  </span>
                  <label className="cyber-toggle-wrap" style={{ margin: 0, flexShrink: 0 }}>
                    <input 
                      type="checkbox"
                      role="switch"
                      aria-checked={boldBoost}
                      aria-label="Bold Text Boost"
                      checked={boldBoost} 
                      onChange={handleBoldBoostToggle}
                      className="cyber-toggle-input"
                    />
                    <span className="cyber-toggle-track">
                      <span className="cyber-toggle-thumb" />
                    </span>
                  </label>
                </div>
              </div>

              {/* Live Reading Specimen */}
              <div 
                data-ledger-item
                style={{
                  padding: '14px 16px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Live Reading Specimen
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--accent-secondary, #c084fc)', fontFamily: selectedFont, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    <span>{selectedFont}</span>
                    <span style={{ color: '#94a3b8' }}>{fontScale}%</span>
                  </div>
                </div>
                <div 
                  ref={specimenContentRef}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.25)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{
                    fontSize: '16px',
                    lineHeight: 1.25,
                    letterSpacing: '-0.02em',
                    color: '#ffffff',
                    fontFamily: selectedFont,
                    fontWeight: boldBoost ? 800 : 700
                  }}>
                    Precision Focus &amp; Quantitative Mastery
                  </div>
                  <div style={{
                    fontSize: '12.5px',
                    lineHeight: 1.5,
                    color: '#cbd5e1',
                    fontFamily: selectedFont,
                    fontWeight: boldBoost ? 600 : 400
                  }}>
                    CAT Quantitative Aptitude, DILR Sets &amp; Reading Comprehension.
                  </div>
                  <div style={{
                    fontSize: '11px',
                    color: '#94a3b8',
                    fontFamily: selectedFont,
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: boldBoost ? 600 : 400
                  }}>
                    0123456789 (x - μ)² / N = σ²
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ========================================================
          PILLAR 2: TARGET EXAM & SCHEDULE
         ======================================================== */}
      {activeSettingsTab === 'schedule' && (
      <section id="section-schedule" role="tabpanel" aria-labelledby="tab-schedule" style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
        {/* Top Utility Bar: Single-Row Aligned Header & Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '0 2px' }}>
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.01em' }}>
            Study Schedule &amp; Exam Target
          </span>

          <div className="settings-inline-date" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <ThemedDatePicker 
              value={startDate || ""}
              onChange={(newDate) => onUpdateStartDate && onUpdateStartDate(newDate)}
            />
            {daysElapsed !== null && (
              <span style={{
                fontSize: '11.5px',
                fontFamily: "'JetBrains Mono', monospace",
                fontVariantNumeric: 'tabular-nums',
                color: '#cbd5e1',
                padding: '0 12px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '8px',
                fontWeight: 600,
                whiteSpace: 'nowrap'
              }}>
                {daysElapsed}d Elapsed
              </span>
            )}
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="minimal-btn-secondary settings-focus-ring settings-tip-anchor settings-tip-right"
              data-tip="Re-run the initial exam & schedule setup wizard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                minHeight: '44px',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 600,
                whiteSpace: 'nowrap'
              }}
              title="Open Setup Wizard"
            >
              <Icons.Compass size={13} />
              <span>Reconfigure</span>
            </button>
          </div>
        </div>

        {/* Grouped Surface: Exam & Schedule Calibration */}
        <div className="settings-ledger-surface">
          {/* Row 1: Active Preparation Target */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 'min(100%, 220px)' }}>
              <span
                className="settings-ledger-title settings-tip-anchor"
                data-tip={activeExam.targetAudience}
                title={activeExam.targetAudience}
                style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
              >
                Active Preparation Target
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-secondary, #c084fc)' }}>
                {activeExam.name}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {activeExam.sections.map((sec, idx) => (
                <span key={idx} style={{
                  fontSize: '11px',
                  padding: '4px 9px',
                  borderRadius: '5px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#cbd5e1'
                }}>
                  <strong style={{ color: sec.color, fontWeight: 700, marginRight: '4px' }}>{sec.shortName}</strong>
                  {sec.name}
                </span>
              ))}
            </div>
          </div>

          {/* Row 2: Aspirant Operating Profile */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 'min(100%, 220px)' }}>
              <span
                className="settings-ledger-title settings-tip-anchor"
                data-tip="Sets baseline daily study capacity and theory-to-practice ratio."
                title="Sets baseline daily study capacity and theory-to-practice ratio."
                style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
              >
                Aspirant Operating Profile
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="settings-focus-ring"
                aria-pressed={selectedPersona === 'working_professional'}
                onClick={(e) => {
                  tactileClick(e);
                  handleSelectPersona('working_professional');
                }}
                style={{
                  cursor: 'pointer',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '7px',
                  background: selectedPersona === 'working_professional' ? 'linear-gradient(145deg, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0.05) 100%)' : 'rgba(255, 255, 255, 0.02)',
                  border: selectedPersona === 'working_professional' ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: selectedPersona === 'working_professional' ? '0 4px 14px rgba(139, 92, 246, 0.16)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'background 0.15s ease, border-color 0.15s ease'
                }}
              >
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: selectedPersona === 'working_professional' ? '#ffffff' : '#cbd5e1' }}>
                  Working Professional
                </span>
                <span style={{ fontSize: '10px', color: '#cbd5e1', background: 'rgba(255, 255, 255, 0.06)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  ~3h/d
                </span>
                {selectedPersona === 'working_professional' && <Icons.Check size={12} color="var(--accent-secondary, #c084fc)" />}
              </button>

              <button
                type="button"
                className="settings-focus-ring"
                aria-pressed={selectedPersona === 'college_student'}
                onClick={(e) => {
                  tactileClick(e);
                  handleSelectPersona('college_student');
                }}
                style={{
                  cursor: 'pointer',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '7px',
                  background: selectedPersona === 'college_student' ? 'linear-gradient(145deg, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0.05) 100%)' : 'rgba(255, 255, 255, 0.02)',
                  border: selectedPersona === 'college_student' ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: selectedPersona === 'college_student' ? '0 4px 14px rgba(139, 92, 246, 0.16)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'background 0.15s ease, border-color 0.15s ease'
                }}
              >
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: selectedPersona === 'college_student' ? '#ffffff' : '#cbd5e1' }}>
                  Student / College Aspirant
                </span>
                <span style={{ fontSize: '10px', color: '#cbd5e1', background: 'rgba(255, 255, 255, 0.06)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  ~5h/d
                </span>
                {selectedPersona === 'college_student' && <Icons.Check size={12} color="var(--accent-secondary, #c084fc)" />}
              </button>
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Row 3: Timeline Horizon & Pace */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 'min(100%, 220px)' }}>
              <span
                className="settings-ledger-title settings-tip-anchor"
                data-tip="Scales your default daily target hours across your exam runway."
                title="Scales your default daily target hours across your exam runway."
                style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
              >
                Timeline Horizon &amp; Pace
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {TIMELINE_HORIZONS.map((h) => {
                const isSel = timelineHorizon === h.id;
                const currentH = selectedPersona === 'working_professional' 
                  ? Math.max(2.0, Number((h.dailyHours * 0.75).toFixed(1))) 
                  : h.dailyHours;

                return (
                  <button
                    key={h.id}
                    type="button"
                    className="settings-focus-ring"
                    aria-pressed={isSel}
                    onClick={(e) => {
                      tactileClick(e);
                      handleSelectTimeline(h.id);
                    }}
                    style={{
                      cursor: 'pointer',
                      padding: '8px 12px',
                      minHeight: '44px',
                      background: isSel ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(139, 92, 246, 0.08) 100%)' : 'rgba(255, 255, 255, 0.02)',
                      border: isSel ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'background 0.15s ease, border-color 0.15s ease'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 600, color: isSel ? '#ffffff' : '#cbd5e1' }}>
                      {h.name}
                    </span>
                    <span style={{ fontSize: '10px', color: isSel ? 'var(--accent-secondary, #c084fc)' : '#cbd5e1', background: 'rgba(255, 255, 255, 0.06)', padding: '2px 5px', borderRadius: '4px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                      {currentH.toFixed(1)}h/d
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Row 4: Daily Target Hours & Activity */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 'min(100%, 220px)' }}>
              <span
                className="settings-ledger-title settings-tip-anchor"
                data-tip="Fine-tune your daily study goal in 30-minute increments."
                title="Fine-tune your daily study goal in 30-minute increments."
                style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
              >
                Daily Target Hours &amp; Activity
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px', flex: '1 1 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    className="settings-focus-ring"
                    aria-label="Decrease daily target hours by 0.5h"
                    onClick={() => handleAdjustHours(-0.5)}
                    disabled={targetDailyHours <= 1.5}
                    style={{
                      minWidth: '52px',
                      minHeight: '44px',
                      padding: '8px 12px',
                      background: 'rgba(255, 255, 255, 0.07)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      borderRadius: '6px',
                      color: targetDailyHours <= 1.5 ? '#64748b' : '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      cursor: targetDailyHours <= 1.5 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    -0.5h
                  </button>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc', minWidth: '96px', textAlign: 'center', fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    {typeof customElements !== 'undefined' && 'willUpdate' in (customElements.get?.('number-flow-react')?.prototype || {}) ? (
                      <NumberFlow value={targetDailyHours} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} />
                    ) : (
                      <span>{targetDailyHours.toFixed(1)}</span>
                    )}
                    <span>hrs / day</span>
                  </span>
                  <button
                    type="button"
                    className="settings-focus-ring"
                    aria-label="Increase daily target hours by 0.5h"
                    onClick={() => handleAdjustHours(0.5)}
                    disabled={targetDailyHours >= 10.0}
                    style={{
                      minWidth: '52px',
                      minHeight: '44px',
                      padding: '8px 12px',
                      background: 'rgba(255, 255, 255, 0.07)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      borderRadius: '6px',
                      color: targetDailyHours >= 10.0 ? '#64748b' : '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      cursor: targetDailyHours >= 10.0 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    +0.5h
                  </button>
                </div>

                {/* Clean Activity Breakdown Tags */}
                <div style={{ display: 'flex', gap: '8px', fontSize: '11px', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(168, 85, 247, 0.28)', padding: '5px 10px', borderRadius: '5px', color: '#cbd5e1' }}>
                    <span>Theory</span>
                    <strong style={{ color: '#e9d5ff', fontVariantNumeric: 'tabular-nums' }}>{activityBreakdown.concept}h</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(52, 211, 153, 0.08)', border: '1px solid rgba(52, 211, 153, 0.25)', padding: '5px 10px', borderRadius: '5px', color: '#cbd5e1' }}>
                    <span>Drills</span>
                    <strong style={{ color: '#a7f3d0', fontVariantNumeric: 'tabular-nums' }}>{activityBreakdown.practice}h</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(251, 191, 36, 0.08)', border: '1px solid rgba(251, 191, 36, 0.25)', padding: '5px 10px', borderRadius: '5px', color: '#cbd5e1' }}>
                    <span>Analysis</span>
                    <strong style={{ color: '#fde68a', fontVariantNumeric: 'tabular-nums' }}>{activityBreakdown.analysis}h</strong>
                  </span>
                </div>
              </div>

              {/* Proportional Visual Allocation Bar */}
              <div className="settings-allocation-track" style={{ maxWidth: '340px' }} aria-hidden="true">
                <div className="settings-allocation-seg" style={{ width: `${(activityBreakdown.concept / targetDailyHours) * 100}%`, background: '#a855f7' }} />
                <div className="settings-allocation-seg" style={{ width: `${(activityBreakdown.practice / targetDailyHours) * 100}%`, background: '#34d399' }} />
                <div className="settings-allocation-seg" style={{ width: `${(activityBreakdown.analysis / targetDailyHours) * 100}%`, background: '#fbbf24' }} />
              </div>
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Row 5: Daily Quota Rollover Protocol */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 'min(100%, 220px)' }}>
              <span
                className="settings-ledger-title settings-tip-anchor"
                data-tip="Strict resets unmet targets at midnight; Rollover carries missed targets into tomorrow."
                title="Strict resets unmet targets at midnight; Rollover carries missed targets into tomorrow."
                style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
              >
                Daily Quota Rollover Protocol
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button 
                type="button"
                className="settings-focus-ring"
                aria-pressed={quotaRolloverMode === 'strict'}
                onClick={(e) => {
                  tactileClick(e);
                  if (onSelectQuotaRolloverMode) onSelectQuotaRolloverMode('strict');
                }}
                style={{
                  cursor: 'pointer',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px',
                  background: quotaRolloverMode === 'strict' ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(139, 92, 246, 0.08) 100%)' : 'rgba(255, 255, 255, 0.02)',
                  border: quotaRolloverMode === 'strict' ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'background 0.15s ease, border-color 0.15s ease'
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 600, color: quotaRolloverMode === 'strict' ? '#ffffff' : '#cbd5e1' }}>
                  Strict Mode
                </span>
                {quotaRolloverMode === 'strict' && <Icons.Check size={12} color="var(--accent-secondary, #c084fc)" />}
              </button>

              <button 
                type="button"
                className="settings-focus-ring"
                aria-pressed={quotaRolloverMode === 'rollover'}
                onClick={(e) => {
                  tactileClick(e);
                  if (onSelectQuotaRolloverMode) onSelectQuotaRolloverMode('rollover');
                }}
                style={{
                  cursor: 'pointer',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px',
                  background: quotaRolloverMode === 'rollover' ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(139, 92, 246, 0.08) 100%)' : 'rgba(255, 255, 255, 0.02)',
                  border: quotaRolloverMode === 'rollover' ? '1.5px solid rgba(168, 85, 247, 0.65)' : '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'background 0.15s ease, border-color 0.15s ease'
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 600, color: quotaRolloverMode === 'rollover' ? '#ffffff' : '#cbd5e1' }}>
                  Rollover Mode
                </span>
                {quotaRolloverMode === 'rollover' && <Icons.Check size={12} color="var(--accent-secondary, #c084fc)" />}
              </button>
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Row 6: Syllabus Breakdown & Section Targets */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '200px' }}>
              <span className="settings-ledger-title" style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
                Syllabus Breakdown &amp; Section Targets
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {activeExam.sections.map((sec) => {
                const adjQuotas = getAdjustedDailyQuotas(activeExam.id, timelineHorizon, selectedPersona);
                const currentQuota = adjQuotas[sec.slotKey] || sec.defaultDailyQuota;

                return (
                  <div
                    key={sec.slotKey}
                    style={{
                      padding: '6px 12px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.09)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <span style={{ fontSize: '11px', color: sec.color || 'var(--accent-secondary, #c084fc)', fontWeight: 700 }}>
                      {sec.shortName}
                    </span>
                    <span style={{ fontSize: '11.5px', color: '#f1f5f9' }}>
                      <strong style={{ fontFamily: 'monospace' }}>{currentQuota} {sec.unit}</strong>/d
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ========================================================
          PILLAR 3: CLOUD & SYNC
         ======================================================== */}
      {activeSettingsTab === 'cloud' && (
      <section id="section-cloud" role="tabpanel" aria-labelledby="tab-cloud" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '0 2px' }}>
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.01em' }}>
            Backups &amp; Cross-Device Sync
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onTriggerManualSync}
              disabled={!user}
              className="minimal-btn-secondary settings-focus-ring"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                minHeight: '44px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 600,
                opacity: !user ? 0.6 : 1,
                cursor: !user ? 'not-allowed' : 'pointer'
              }}
              title={!user ? 'Sign in to sync with cloud' : 'Force cloud synchronization now'}
            >
              <Icons.RefreshCw size={12} />
              <span>Sync Now</span>
            </button>

            <button
              type="button"
              onClick={onOpenDataAuditModal}
              className="minimal-btn-secondary settings-focus-ring"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                minHeight: '44px',
                borderRadius: '6px',
                fontSize: '11.5px',
                fontWeight: 600
              }}
            >
              <Icons.Activity size={12} />
              <span>Storage Ledger</span>
            </button>
          </div>
        </div>

        {/* Grouped Surface: Backups & Cloud Sync */}
        <div className="settings-ledger-surface">
          {/* Row 1: Encrypted Snapshot Backup */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '220px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  className="settings-ledger-title settings-tip-anchor"
                  data-tip="Export or restore a password-encrypted archive of your local study records."
                  title="Export or restore a password-encrypted archive of your local study records."
                  style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
                >
                  Encrypted Snapshot Backup
                </span>
                <span style={{ fontSize: '10px', color: '#cbd5e1', fontFamily: 'monospace', background: 'rgba(255, 255, 255, 0.08)', padding: '2px 7px', borderRadius: '4px' }}>
                  AES-256 GCM
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setEncryptedModalMode('export');
                  setIsEncryptedModalOpen(true);
                }}
                className="minimal-btn-secondary settings-focus-ring"
                style={{
                  fontSize: '11.5px',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#ffffff',
                  fontWeight: 600
                }}
              >
                <Icons.Download size={12} />
                <span>Download Backup</span>
              </button>

              <button
                type="button"
                onClick={() => encryptedFileInputRef.current?.click()}
                className="minimal-btn-secondary settings-focus-ring"
                style={{
                  fontSize: '11.5px',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px'
                }}
              >
                <Icons.Upload size={12} />
                <span>Restore Backup</span>
              </button>

              <button
                type="button"
                onClick={onExport}
                className="minimal-btn-secondary settings-focus-ring"
                style={{
                  fontSize: '11.5px',
                  padding: '8px 14px',
                  minHeight: '44px',
                  borderRadius: '6px',
                  color: '#cbd5e1'
                }}
                title="Export raw JSON without encryption"
              >
                <span>Export Raw JSON</span>
              </button>

              <input
                type="file"
                ref={encryptedFileInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setSelectedEncryptedFile(file);
                  setEncryptedModalMode('import');
                  setIsEncryptedModalOpen(true);
                  e.target.value = '';
                }}
                style={{ display: 'none' }}
                accept=".enc,.json"
              />
              <input type="file" ref={fileInputRef} onChange={onImport} style={{ display: 'none' }} accept=".json" />
            </div>
          </div>

          <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.07)' }} />

          {/* Row 2: Cross-Device Cloud Sync */}
          <div data-ledger-item className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '220px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc' }}>
                  Cross-Device Cloud Sync
                </span>
                <span style={{ fontSize: '10px', color: user ? '#34d399' : '#94a3b8', background: user ? 'rgba(52, 211, 153, 0.1)' : 'rgba(255, 255, 255, 0.05)', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                  {user ? 'Authenticated' : 'Local Standalone'}
                </span>
              </div>
            </div>

            <div>
              {user ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <AvatarRenderer 
                    avatar={profAvatar}
                    name={profName}
                    avatarBg={profAvatarBg}
                    size={30}
                    status="online"
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#f8fafc' }}>{user.displayName || profName}</span>
                    <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>{user.email}</span>
                  </div>
                  <button 
                    type="button" 
                    className="minimal-btn-secondary settings-focus-ring"
                    onClick={handleLogOut}
                    style={{
                      marginLeft: '8px',
                      padding: '8px 14px',
                      minHeight: '44px',
                      fontSize: '11.5px',
                      borderRadius: '6px'
                    }}
                  >
                    <Icons.LogOut size={12} />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={loading}
                    className="minimal-btn-secondary settings-focus-ring"
                    style={{
                      padding: '8px 14px',
                      minHeight: '44px',
                      fontSize: '11.5px',
                      borderRadius: '6px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowEmailAuth(!showEmailAuth)}
                    className="minimal-btn-secondary settings-focus-ring"
                    style={{
                      padding: '8px 14px',
                      minHeight: '44px',
                      fontSize: '11.5px',
                      borderRadius: '6px',
                      color: '#cbd5e1'
                    }}
                  >
                    <span>{showEmailAuth ? 'Hide Email Form' : 'Sign in with Email'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Collapsible Email Auth Form */}
          {showEmailAuth && !user && (
            <div style={{
              padding: '16px 20px',
              background: 'rgba(255, 255, 255, 0.015)',
              borderTop: '1px solid rgba(255, 255, 255, 0.05)'
            }}>
              <div className="auth-tab-switch-row" style={{ marginBottom: '10px' }}>
                <button 
                  type="button" 
                  className={`auth-tab-btn settings-focus-ring ${!isSignUp ? 'active' : ''}`}
                  onClick={() => setIsSignUp(false)}
                  style={{ fontSize: '11px', padding: '6px 12px', minHeight: '36px' }}
                >
                  Log In
                </button>
                <button 
                  type="button" 
                  className={`auth-tab-btn settings-focus-ring ${isSignUp ? 'active' : ''}`}
                  onClick={() => setIsSignUp(true)}
                  style={{ fontSize: '11px', padding: '6px 12px', minHeight: '36px' }}
                >
                  Create Account
                </button>
              </div>

              <form className="cloud-auth-form" onSubmit={handleAuth} style={{ maxWidth: '340px' }}>
                {isSignUp && (
                  <div className="auth-form-field" style={{ marginBottom: '6px' }}>
                    <div className="auth-input-container">
                      <Icons.User size={12} className="auth-icon" />
                      <input 
                        type="text" 
                        placeholder="Display Name" 
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                        style={{ fontSize: '12px' }}
                      />
                    </div>
                  </div>
                )}

                <div className="auth-form-field" style={{ marginBottom: '6px' }}>
                  <div className="auth-input-container">
                    <Icons.Mail size={12} className="auth-icon" />
                    <input 
                      type="email" 
                      placeholder="aspirant@gmail.com" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      style={{ fontSize: '12px' }}
                    />
                  </div>
                </div>

                <div className="auth-form-field" style={{ marginBottom: '8px' }}>
                  <div className="auth-input-container">
                    <Icons.Key size={12} className="auth-icon" />
                    <input 
                      type="password" 
                      placeholder="••••••••" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      style={{ fontSize: '12px' }}
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="minimal-btn-primary settings-focus-ring" 
                  disabled={loading} 
                  style={{ width: '100%', justifyContent: 'center', padding: '8px 14px', minHeight: '44px', fontSize: '12px', borderRadius: '6px' }}
                >
                  {loading ? 'Syncing Account...' : (isSignUp ? 'Create Account & Sync' : 'Sign In & Sync')}
                </button>
                <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#94a3b8', lineHeight: 1.4 }}>
                  Local data stays on your device. Signing in enables encrypted cloud backup.
                </p>
              </form>
            </div>
          )}
        </div>
      </section>
      )}

      {/* ========================================================
          PILLAR 4: SYSTEM & DANGER ZONE
         ======================================================== */}
      {activeSettingsTab === 'danger' && (
      <section id="section-danger" role="tabpanel" aria-labelledby="tab-danger" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', padding: '0 2px' }}>
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.01em' }}>
            Build Info &amp; Destructive Actions
          </span>
        </div>

        {/* Neutral Surface: CATalyze System Build & Legal */}
        <div data-ledger-item className="settings-ledger-surface">
          <div className="settings-ledger-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: '220px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  className="settings-ledger-title settings-tip-anchor"
                  data-tip="Check for client updates or review local-first privacy & terms."
                  title="Check for client updates or review local-first privacy & terms."
                  style={{ fontSize: '13.5px', fontWeight: 600, color: '#f8fafc', cursor: 'help' }}
                >
                  CATalyze Build <span style={{ color: '#ffffff', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>v1.1.0</span>
                </span>
                <span style={{ fontSize: '10px', color: 'var(--accent-secondary, #c084fc)', background: 'rgba(192, 132, 252, 0.12)', padding: '2px 7px', borderRadius: '4px', fontWeight: 600 }}>
                  Stable Channel
                </span>
              </div>
              {updateStatusMsg && (
                <div style={{
                  fontSize: '11px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  marginTop: '4px',
                  background: updateStatusMsg.type === 'success' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(139, 92, 246, 0.12)',
                  color: updateStatusMsg.type === 'success' ? '#4ade80' : 'var(--accent-secondary, #c084fc)'
                }}>
                  {updateStatusMsg.text}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleCheckUpdateClick}
                disabled={checkingUpdate}
                className="minimal-btn-secondary settings-focus-ring"
                style={{ padding: '8px 14px', minHeight: '44px', fontSize: '11.5px', borderRadius: '6px' }}
              >
                <Icons.RefreshCw size={12} className={checkingUpdate ? 'animate-spin' : ''} />
                <span>{checkingUpdate ? 'Checking...' : 'Check for Updates'}</span>
              </button>

              {onOpenTerms && (
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="minimal-btn-secondary settings-focus-ring"
                  style={{ padding: '8px 14px', minHeight: '44px', fontSize: '11.5px', borderRadius: '6px' }}
                >
                  <Icons.Shield size={12} />
                  <span>Privacy &amp; Terms</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Red-Accented Danger Zone Surface */}
        <div data-ledger-item style={{
          background: 'rgba(24, 14, 20, 0.88)',
          border: '1px solid rgba(239, 68, 68, 0.32)',
          boxShadow: '0 16px 40px -16px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
          borderRadius: '14px',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: '220px', maxWidth: '62ch' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#fca5a5' }}>
                  Reset Preparation Progress
                </span>
                <span style={{ fontSize: '10px', color: '#fca5a5', background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '2px 7px', borderRadius: '4px', fontWeight: 600 }}>
                  Destructive Action
                </span>
              </div>
              <span style={{ fontSize: '11.5px', color: '#cbd5e1', lineHeight: 1.5 }}>
                Irreversibly clear all local study logs, mock test scores, mistake vault entries, and restore syllabus to default.
              </span>
            </div>

            <button
              type="button"
              className="settings-focus-ring"
              onClick={onReset}
              style={{
                fontSize: '12px',
                fontWeight: 600,
                padding: '8px 16px',
                minHeight: '44px',
                borderRadius: '6px',
                background: 'rgba(239, 68, 68, 0.16)',
                color: '#fecaca',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                cursor: 'pointer',
                transition: 'background 0.15s ease, border-color 0.15s ease',
                flexShrink: 0
              }}
            >
              Reset All Progress
            </button>
          </div>
        </div>
      </section>
      )}

      {/* Zero-Knowledge Encrypted Backup Modal */}
      <EncryptedBackupModal
        isOpen={isEncryptedModalOpen}
        mode={encryptedModalMode}
        onClose={() => setIsEncryptedModalOpen(false)}
        onExportConfirm={(passphrase) => onExportEncrypted && onExportEncrypted(passphrase)}
        onImportConfirm={(file, passphrase) => onImportEncrypted && onImportEncrypted(file, passphrase)}
        selectedFile={selectedEncryptedFile}
      />
    </div>
  );
}

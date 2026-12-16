import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Zap,
  ClipboardList,
  Columns2,
  Link2,
  Check,
} from 'lucide-react';
import { MathText } from '../MathText';
import { getSimulation } from '../../content/simulations';
import type { SimulationPreset } from '../../content/types';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useLayout } from './LayoutContext';
import { TopicGuideView } from './TopicGuideView';
import { TopicProblemsView } from './TopicProblemsView';
import { serializeSimParams } from '../../hooks/useUrlSync';

interface SimulationLayoutProps {
  title: string;
  description: string;
  slug?: string;
  canvasContent: ReactNode;
  theoryContent: ReactNode;
  controlsContent: ReactNode;
  /** Deprecated: kept optional for unmigrated pages; omitted from UI to reduce cognitive load. */
  metricsContent?: ReactNode;
  actionsContent?: ReactNode;
  challengeContent?: ReactNode;
  shareParams?: Record<string, unknown>;
  onShare?: () => void;
  running?: boolean;
}

function presetMatches(
  preset: SimulationPreset,
  shareParams?: Record<string, unknown>
): boolean {
  if (!shareParams) return false;
  return Object.entries(preset.params).every(([k, v]) => {
    const cur = shareParams[k];
    if (typeof v === 'number' && typeof cur === 'number') {
      return Math.abs(cur - v) < 1e-3;
    }
    return String(cur) === String(v);
  });
}

export function SimulationLayout({
  title,
  description,
  slug,
  canvasContent,
  theoryContent,
  controlsContent,
  actionsContent,
  challengeContent,
  shareParams,
  onShare,
}: SimulationLayoutProps) {
  const entry = slug ? getSimulation(slug) : undefined;
  const [theoryOpen, setTheoryOpen] = useState(false);
  const { sidebarCollapsed, wideCanvas, setWideCanvas, setSidebarCollapsed } = useLayout();
  const prevSidebarRef = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [shareStatus, setShareStatus] = useState<'' | 'Copied' | 'Copy failed'>('');

  const embed = searchParams.get('embed') === '1';
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab === 'guide' || rawTab === 'practice' ? 'practice' : 'sim';

  usePageTitle(entry ? `${entry.shortTitle} · SN1 Mechanics` : `${title} · SN1 Mechanics`);

  const toggleWide = useCallback(() => {
    setWideCanvas((w) => {
      const next = !w;
      if (next) {
        prevSidebarRef.current = sidebarCollapsed;
        setSidebarCollapsed(true);
      } else {
        setSidebarCollapsed(prevSidebarRef.current);
      }
      return next;
    });
  }, [setWideCanvas, setSidebarCollapsed, sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        toggleWide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleWide]);

  const setTab = (tab: 'sim' | 'practice') => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'sim') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  };

  const applyParamSet = (params?: Record<string, string | number | boolean>) => {
    const next = new URLSearchParams();
    if (embed) next.set('embed', '1');
    const urlTheme = searchParams.get('theme');
    if (urlTheme) next.set('theme', urlTheme);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) {
          next.set(k, String(v));
        }
      }
    }
    setSearchParams(next, { replace: true });
  };

  const handleShareClick = async () => {
    if (onShare) {
      onShare();
      return;
    }
    if (shareParams) {
      try {
        const qs = serializeSimParams(shareParams);
        const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
        window.history.replaceState(null, '', newUrl);
        await navigator.clipboard.writeText(window.location.href);
        setShareStatus('Copied');
      } catch {
        setShareStatus('Copy failed');
      }
      setTimeout(() => setShareStatus(''), 2200);
    }
  };

  const presetsBlock =
    entry?.presets && entry.presets.length > 0 ? (
      <div className="sim-presets-block">
        <span className="sim-presets-label">Presets</span>
        <div className="sim-presets-row">
          {entry.presets.map((preset) => {
            const active = presetMatches(preset, shareParams);
            return (
              <button
                key={preset.id}
                type="button"
                className={`sim-preset-btn${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => applyParamSet(preset.params)}
              >
                <span>
                  <MathText text={preset.label} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  if (embed) {
    return (
      <div className="sim-embed">
        {actionsContent && (
          <div className="sim-embed-bar">
            <span className="sim-embed-title">
              <MathText text={entry?.shortTitle ?? title} />
            </span>
            <div className="sim-embed-actions">{actionsContent}</div>
          </div>
        )}
        <div className="glass-panel sim-canvas-panel">{canvasContent}</div>
        {controlsContent && (
          <details className="glass-panel sim-embed-params" open>
            <summary className="sim-section-heading">Parameters</summary>
            <div className="sim-embed-params-body">
              {presetsBlock}
              {controlsContent}
            </div>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="sim-workspace">
      <div className="sim-topbar">
        {entry ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div className="sim-tab-bar" role="tablist" aria-label="Topic view">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sim'}
                className={`sim-tab-btn${activeTab === 'sim' ? ' active' : ''}`}
                onClick={() => setTab('sim')}
              >
                <Zap size={14} aria-hidden="true" />
                <span>Simulation</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'practice'}
                className={`sim-tab-btn${activeTab === 'practice' ? ' active' : ''}`}
                onClick={() => setTab('practice')}
              >
                <ClipboardList size={14} aria-hidden="true" />
                <span>Tips &amp; practice</span>
              </button>
            </div>
            {slug && (
              <Link
                to={`/problems?sim=${slug}`}
                className="btn-link secondary"
                style={{ padding: '6px 11px', fontSize: '13px' }}
                title="Open this topic's problems side by side with the live simulation"
              >
                <Columns2 size={14} aria-hidden="true" />
                <span>Split-view problems</span>
              </Link>
            )}
          </div>
        ) : (
          <div />
        )}

        {activeTab === 'sim' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div className="sim-topbar-utils" role="toolbar" aria-label="Classroom and figure actions">
              {(shareParams || onShare) && (
                <button
                  type="button"
                  className={`btn-share-toggle ${shareStatus === 'Copied' ? 'active' : 'secondary'}`}
                  onClick={handleShareClick}
                  title="Copy a direct URL to this exact parameter setup"
                >
                  {shareStatus === 'Copied' ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Link2 size={14} aria-hidden="true" />
                  )}
                  <span>{shareStatus || 'Copy setup link'}</span>
                </button>
              )}
              <button
                type="button"
                className={`btn-projector-toggle ${wideCanvas ? 'active' : 'secondary'}`}
                onClick={toggleWide}
                aria-pressed={wideCanvas}
                title={
                  wideCanvas
                    ? 'Exit projector view and restore sidebar (Shortcut: W)'
                    : 'Collapse sidebar and widen figure for classroom projection (Shortcut: W)'
                }
              >
                {wideCanvas ? (
                  <Minimize2 size={14} aria-hidden="true" />
                ) : (
                  <Maximize2 size={14} aria-hidden="true" />
                )}
                <span>Projector view</span>
              </button>
            </div>
            <span className="sr-only" role="status">
              {shareStatus}
            </span>
          </div>
        )}
      </div>

      {/* ── Tab 1: Live Interactive Simulation Stage ── */}
      <div
        className={`sim-layout${wideCanvas ? ' is-wide' : ''}`}
        style={{ display: activeTab === 'sim' ? 'grid' : 'none' }}
      >
        <div className="sim-canvas-col">
          <div className="sim-header">
            <div className="sim-header-copy">
              <h1>
                <MathText text={title} />
              </h1>
              {!wideCanvas && (
                <p className="text-muted textbook-font">
                  <MathText text={description} />
                </p>
              )}
            </div>
            {actionsContent && <div className="sim-header-actions">{actionsContent}</div>}
          </div>

          <div className="glass-panel sim-canvas-panel">{canvasContent}</div>

          {!wideCanvas && entry?.guide.tryThis && (
            <div className="glass-panel sim-try-this">
              <span className="sim-try-label">Try:</span>{' '}
              <span className="textbook-font">
                <MathText text={entry.guide.tryThis} />
              </span>
            </div>
          )}

          {challengeContent && !wideCanvas && (
            <div className="sim-challenge-wrapper">{challengeContent}</div>
          )}

          <div className={`glass-panel sim-theory-panel textbook-font${theoryOpen ? '' : ' collapsed'}`}>
            <button
              type="button"
              className="theory-toggle"
              onClick={() => setTheoryOpen((o) => !o)}
              aria-expanded={theoryOpen}
            >
              {theoryOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              <span className="sim-section-heading" style={{ margin: 0 }}>
                Theory &amp; equations
              </span>
            </button>
            {theoryOpen && <div className="theory-body">{theoryContent}</div>}
          </div>
        </div>

        <div className="sim-companion">
          <div className="glass-panel sim-controls-card">
            <h2 className="sim-section-heading">Parameters</h2>
            {presetsBlock}
            {controlsContent}
          </div>
        </div>
      </div>

      {entry && activeTab === 'practice' && (
        <div className="sim-tab-content">
          <TopicGuideView sim={entry} onLoadSetup={applyParamSet} />
          {slug && <TopicProblemsView slug={slug} onLoadSetup={applyParamSet} />}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Zap,
  ClipboardList,
  Link2,
  Check,
} from 'lucide-react';
import { MathText } from '../MathText';
import { getSimulation } from '../../content/simulations';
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
  const { wideCanvas, setWideCanvas, setSidebarCollapsed } = useLayout();
  const [searchParams, setSearchParams] = useSearchParams();
  const [shareCopied, setShareCopied] = useState(false);

  const embed = searchParams.get('embed') === '1';
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab === 'guide' || rawTab === 'practice' ? 'practice' : 'sim';

  usePageTitle(entry ? `${entry.shortTitle} · SN1 Mechanics` : `${title} · SN1 Mechanics`);

  const toggleWide = () => {
    setWideCanvas((w) => {
      const next = !w;
      if (next) setSidebarCollapsed(true);
      return next;
    });
  };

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
  }, [setWideCanvas, setSidebarCollapsed]);

  const setTab = (tab: 'sim' | 'practice') => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'sim') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  };

  const handleLoadSetup = (params?: Record<string, string | number | boolean>) => {
    const next = new URLSearchParams(searchParams);
    next.delete('tab');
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
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
      } catch {
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
      }
    }
  };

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
            <div className="sim-embed-params-body">{controlsContent}</div>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="sim-workspace">
      <div className="sim-topbar">
        {entry ? (
          <div className="sim-tab-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sim'}
              className={`sim-tab-btn${activeTab === 'sim' ? ' active' : ''}`}
              onClick={() => setTab('sim')}
            >
              <Zap size={14} />
              <span>Simulation</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'practice'}
              className={`sim-tab-btn${activeTab === 'practice' ? ' active' : ''}`}
              onClick={() => setTab('practice')}
            >
              <ClipboardList size={14} />
              <span>Tips &amp; practice</span>
            </button>
          </div>
        ) : (
          <div />
        )}

        {activeTab === 'sim' && (
          <div className="sim-topbar-utils">
            {(shareParams || onShare) && (
              <button
                type="button"
                className={`btn-share-toggle ${shareCopied ? 'active' : 'secondary'}`}
                onClick={handleShareClick}
                title="Copy a link to this exact parameter setup"
              >
                {shareCopied ? <Check size={14} /> : <Link2 size={14} />}
                <span>{shareCopied ? 'Copied' : 'Copy link'}</span>
              </button>
            )}
            <button
              type="button"
              className={`btn-projector-toggle ${wideCanvas ? 'active' : 'secondary'}`}
              onClick={toggleWide}
              aria-pressed={wideCanvas}
              title={wideCanvas ? 'Restore sidebar (Press W)' : 'Collapse sidebar and widen stage (Press W)'}
            >
              {wideCanvas ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{wideCanvas ? 'Exit full width' : 'Full width'}</span>
            </button>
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

          {!wideCanvas && (
            <div className={`glass-panel sim-theory-panel textbook-font${theoryOpen ? '' : ' collapsed'}`}>
              <button
                type="button"
                className="theory-toggle"
                onClick={() => setTheoryOpen((o) => !o)}
                aria-expanded={theoryOpen}
              >
                {theoryOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className="sim-section-heading" style={{ margin: 0 }}>
                  Theory &amp; equations
                </span>
              </button>
              {theoryOpen && <div className="theory-body">{theoryContent}</div>}
            </div>
          )}
        </div>

        <div className="sim-companion">
          <div className="glass-panel sim-controls-card">
            <h2 className="sim-section-heading">Parameters</h2>
            {controlsContent}
          </div>
        </div>
      </div>

      {entry && activeTab === 'practice' && (
        <div className="sim-tab-content">
          <TopicGuideView sim={entry} onLoadSetup={handleLoadSetup} />
          {slug && <TopicProblemsView slug={slug} onLoadSetup={handleLoadSetup} />}
        </div>
      )}
    </div>
  );
}

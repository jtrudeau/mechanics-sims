import { Link } from 'react-router-dom';
import {
  Activity,
  Box,
  Circle,
  ArrowRight,
  MoveHorizontal,
  Gauge,
  Scale,
  Mountain,
  RotateCw,
  GraduationCap,
  LineChart,
  Orbit,
  Triangle,
  Layers,
  ClipboardList,
  type LucideIcon,
} from 'lucide-react';
import { simulations, simulationsByTopic, TOPIC_GROUP_LABELS } from '../content/simulations';
import type { SimIconName, TopicGroup } from '../content/types';
import { usePageTitle } from '../hooks/usePageTitle';
import { MathText } from '../components/MathText';

const UNIT_META: Record<TopicGroup, { unit: string; note: string }> = {
  kinematics: {
    unit: 'Unit 1',
    note: 'Derivatives, definite integrals on motion graphs, and radial/tangential acceleration in 2D.',
  },
  forces: {
    unit: 'Unit 2',
    note: 'Single-body free-body diagrams and tilted axes first, then coupled multi-body constraints and third-law pairs.',
  },
  energy: {
    unit: 'Unit 3',
    note: 'Conservative exchange between kinetic and gravitational potential energy alongside frictional dissipation.',
  },
  rotation: {
    unit: 'Unit 4',
    note: 'Angular motion graphs followed by torque, moment of inertia, and disk-vs-hoop comparison.',
  },
};

const ICON_MAP: Record<SimIconName, LucideIcon> = {
  activity: Activity,
  box: Box,
  circle: Circle,
  'arrow-right': ArrowRight,
  'move-horizontal': MoveHorizontal,
  gauge: Gauge,
  scale: Scale,
  mountain: Mountain,
  'rotate-cw': RotateCw,
  chart: LineChart,
  orbit: Orbit,
  triangle: Triangle,
  layers: Layers,
};

export default function Home() {
  usePageTitle('SN1 Mechanics Simulations');

  return (
    <div className="home-page">
      <section className="home-hero glass-panel">
        <p className="home-eyebrow">203-SN1-RE · Classical mechanics</p>
        <h1>SN1 Mechanics Simulations</h1>
        <p className="home-lede textbook-font">
          Interactive figures that relate mathematical representations—equations, free-body
          diagrams, and graphs—to the motion under study. Start with kinematics graphs, then
          forces, energy, and rotation. Problem sets check numerical answers in the browser.
        </p>
        <div className="home-cta-row">
          <a href="#simulations" className="btn-link">
            Browse simulations
          </a>
          <Link to="/problems" className="btn-link">
            <ClipboardList size={16} />
            Problem sets
          </Link>
          <Link to="/for-teachers" className="btn-link secondary">
            <GraduationCap size={16} />
            For teachers
          </Link>
        </div>
      </section>

      <section id="simulations" className="home-sims">
        <div className="home-section-head">
          <h2>Simulations by course unit</h2>
          <p className="text-muted">
            {simulations.length} interactive figures ordered to match the 203-SN1-RE mechanics progression.
          </p>
        </div>

        <div className="home-units-stack">
          {(() => {
            let seq = 0;
            return simulationsByTopic().map(({ group, items }) => {
              const meta = UNIT_META[group];
              return (
                <div key={group} className="home-unit-block">
                  <div className="home-unit-head">
                    <div className="home-unit-title-row">
                      <span className="home-unit-badge">{meta.unit}</span>
                      <h3>{TOPIC_GROUP_LABELS[group]}</h3>
                      <span className="home-unit-count">
                        {items.length} {items.length === 1 ? 'figure' : 'figures'}
                      </span>
                    </div>
                    <p className="text-muted home-unit-note">{meta.note}</p>
                  </div>

                  <div className="home-card-grid">
                    {items.map((sim) => {
                      seq += 1;
                      const numLabel = String(seq).padStart(2, '0');
                      const Icon = ICON_MAP[sim.icon];
                      return (
                        <article key={sim.slug} className="home-card glass-panel">
                          <div className="home-card-top">
                            <span className="home-card-index">Fig. {numLabel}</span>
                            <Icon size={17} className="home-card-icon" aria-hidden="true" />
                          </div>
                          <h4>{sim.shortTitle}</h4>
                          <p className="text-muted home-card-blurb">
                            <MathText text={sim.blurb} />
                          </p>
                          <div className="home-card-actions">
                            <Link to={sim.simPath} className="btn-link">
                              Open simulation
                            </Link>
                            <Link to={`/problems?sim=${sim.slug}`} className="btn-link secondary">
                              Split-view problems
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </section>

      <section className="glass-panel problems-hero" style={{ marginTop: 8 }}>
        <h2 style={{ marginBottom: 8 }}>Problem sets</h2>
        <p className="text-muted textbook-font" style={{ maxWidth: 640 }}>
          Checkable short items, then a multi-step homework / class problem on each topic. Load
          setup opens the matching simulation with the problem’s parameters.
        </p>
        <div className="home-card-actions" style={{ marginTop: 14 }}>
          <Link to="/problems" className="btn-link">
            <ClipboardList size={16} />
            Work the problem sets
          </Link>
        </div>
      </section>

      <p className="text-muted" style={{ fontSize: 13 }}>
        Joel Trudeau, Dawson College Physics.{' '}
        <Link to="/about" style={{ color: 'var(--primary)', fontWeight: 600 }}>
          About
        </Link>
      </p>
    </div>
  );
}

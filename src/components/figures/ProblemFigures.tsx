import type { ReactNode } from 'react';
import { InlineMath } from 'react-katex';

const INK = '#0f172a';
const MUTED = '#334155';
const ACCENT = '#1d4ed8';
const GROUND = '#57534e';

function ArrowMarker({ id, color = INK }: { id: string; color?: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      orient="auto-start-reverse"
    >
      <path d="M 0 1.2 L 9 5 L 0 8.8 Z" fill={color} />
    </marker>
  );
}

function FigMath({
  x,
  y,
  math,
  color,
  anchor = 'start',
  w = 110,
  h = 30,
}: {
  x: number;
  y: number;
  math: string;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  w?: number;
  h?: number;
}) {
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return (
    <foreignObject x={left} y={y - h * 0.78} width={w} height={h} overflow="visible">
      <div className={`fig-katex fig-katex-${anchor}`} style={{ color: color ?? INK }}>
        <InlineMath math={math} />
      </div>
    </foreignObject>
  );
}

function Frame({
  viewBox,
  children,
}: {
  viewBox: string;
  children: ReactNode;
}) {
  return (
    <svg
      className="problem-figure-svg"
      viewBox={viewBox}
      role="img"
      aria-hidden="true"
    >
      <defs>
        <ArrowMarker id="ah-ink" />
        <ArrowMarker id="ah-blue" color={ACCENT} />
      </defs>
      {children}
    </svg>
  );
}

function TwoStageMotion() {
  return (
    <Frame viewBox="0 0 420 150">
      <line x1="30" y1="88" x2="395" y2="88" stroke={INK} strokeWidth="1.4" markerEnd="url(#ah-ink)" />
      <FigMath x={403} y={92} math="x" w={24} h={24} />
      {[30, 130, 270, 370].map((x) => (
        <line key={x} x1={x} y1="82" x2={x} y2="94" stroke={INK} strokeWidth="1.4" />
      ))}
      <rect x="21" y="56" width="18" height="12" rx="2" fill="#e2e8f0" stroke={INK} strokeWidth="1.2" />
      <circle cx="25" cy="72" r="3.8" fill={INK} />
      <circle cx="35" cy="72" r="3.8" fill={INK} />
      <FigMath x={80} y={40} math="a=+2.0\,\mathrm{m/s}^2" anchor="middle" w={140} />
      <FigMath x={200} y={40} math="v=\mathrm{const}" anchor="middle" w={100} />
      <FigMath x={320} y={40} math="a=-3.0\,\mathrm{m/s}^2" anchor="middle" w={140} />
      <text x="30" y="112" textAnchor="middle" className="fig-label">0 s</text>
      <text x="130" y="112" textAnchor="middle" className="fig-label">4.0 s</text>
      <text x="270" y="112" textAnchor="middle" className="fig-label">10.0 s</text>
      <text x="370" y="112" textAnchor="middle" className="fig-label">stop</text>
      <text x="210" y="138" className="fig-caption">from rest · three successive stages</text>
    </Frame>
  );
}

function HillCrest() {
  return (
    <Frame viewBox="0 0 360 200">
      <path
        d="M 20 170 Q 80 170 120 110 Q 180 20 240 110 Q 280 170 340 170"
        fill="none"
        stroke={GROUND}
        strokeWidth="2.2"
      />
      <path d="M 20 170 L 340 170" stroke="#d6d3d1" strokeWidth="1" strokeDasharray="4 4" />
      <circle cx="180" cy="48" r="11" fill="#cbd5e1" stroke={INK} strokeWidth="1.4" />
      <line x1="180" y1="48" x2="180" y2="118" stroke={MUTED} strokeWidth="1" strokeDasharray="3 3" />
      <FigMath x={196} y={92} math="R" w={28} />
      <path d="M 180 48 L 210 48" stroke={ACCENT} strokeWidth="1.6" markerEnd="url(#ah-blue)" />
      <FigMath x={218} y={42} math="\vec{v}" color={ACCENT} w={36} />
      <text x="188" y="36" className="fig-label">crest</text>
      <text x="180" y="188" className="fig-caption">circular crest · particle at the top</text>
    </Frame>
  );
}

function FlywheelRim() {
  return (
    <Frame viewBox="0 0 280 240">
      <circle cx="130" cy="120" r="72" fill="#e0f2fe" stroke={INK} strokeWidth="1.8" />
      <circle cx="130" cy="120" r="3.5" fill={INK} />
      <line x1="130" y1="120" x2="202" y2="120" stroke={INK} strokeWidth="1.3" />
      <circle cx="202" cy="120" r="5" fill="#b91c1c" stroke={INK} strokeWidth="0.8" />
      <FigMath x={158} y={110} math="R" w={28} />
      <text x="212" y="116" className="fig-label">P</text>
      <line x1="202" y1="120" x2="202" y2="58" stroke="#047857" strokeWidth="1.8" markerEnd="url(#ah-ink)" />
      <FigMath x={210} y={70} math="\vec{v}" color="#047857" w={36} />
      <line x1="202" y1="120" x2="150" y2="120" stroke="#9a3412" strokeWidth="1.8" markerEnd="url(#ah-ink)" />
      <FigMath x={148} y={142} math="\vec{a}_r" color="#9a3412" w={44} />
      <line x1="202" y1="120" x2="202" y2="168" stroke="#9f1239" strokeWidth="1.8" markerEnd="url(#ah-ink)" />
      <FigMath x={210} y={164} math="\vec{a}_t" color="#9f1239" w={44} />
      <text x="130" y="220" className="fig-caption">fixed axis · point P on the rim</text>
    </Frame>
  );
}

function CartHanger() {
  return (
    <Frame viewBox="0 0 380 200">
      <line x1="24" y1="86" x2="250" y2="86" stroke={GROUND} strokeWidth="2.4" />
      <rect x="70" y="58" width="70" height="28" fill="#e2e8f0" stroke={INK} strokeWidth="1.3" />
      <FigMath x={105} y={76} math="m_c" anchor="middle" w={44} />
      <line x1="140" y1="72" x2="268" y2="72" stroke={INK} strokeWidth="1.2" />
      <circle cx="268" cy="72" r="10" fill="none" stroke={INK} strokeWidth="1.5" />
      <circle cx="268" cy="72" r="2" fill={INK} />
      <line x1="278" y1="72" x2="278" y2="128" stroke={INK} strokeWidth="1.2" />
      <rect x="266" y="128" width="24" height="28" fill="#fee2e2" stroke={INK} strokeWidth="1.3" />
      <FigMath x={318} y={148} math="m_h" w={44} />
      <FigMath x={105} y={118} math="\mu_k" anchor="middle" w={44} />
      <text x="190" y="178" className="fig-caption">horizontal track · light string · pulley</text>
    </Frame>
  );
}

function TwoBlocks() {
  return (
    <Frame viewBox="0 0 360 150">
      <line x1="20" y1="100" x2="340" y2="100" stroke={GROUND} strokeWidth="2.2" />
      <rect x="90" y="58" width="70" height="42" fill="#dbeafe" stroke={INK} strokeWidth="1.3" />
      <rect x="160" y="50" width="86" height="50" fill="#fee2e2" stroke={INK} strokeWidth="1.3" />
      <FigMath x={125} y={84} math="m_1" anchor="middle" w={44} />
      <FigMath x={203} y={80} math="m_2" anchor="middle" w={44} />
      <line x1="44" y1="78" x2="88" y2="78" stroke={ACCENT} strokeWidth="1.8" markerEnd="url(#ah-blue)" />
      <FigMath x={52} y={64} math="F" color={ACCENT} w={28} />
      <text x="180" y="132" className="fig-caption">frictionless floor · contact between the blocks</text>
    </Frame>
  );
}

function InclineBlock() {
  return (
    <Frame viewBox="0 0 340 200">
      <polygon points="36,168 280,168 280,52" fill="#f5f5f4" stroke={INK} strokeWidth="1.6" />
      <g transform="rotate(-27 150 120)">
        <rect x="118" y="86" width="56" height="28" fill="#e2e8f0" stroke={INK} strokeWidth="1.3" />
        <FigMath x={146} y={105} math="m" anchor="middle" w={28} />
      </g>
      <path d="M 280 168 A 36 36 0 0 1 258 140" fill="none" stroke={MUTED} strokeWidth="1.1" />
      <FigMath x={248} y={162} math="\theta" w={28} />
      <FigMath x={170} y={190} math="\mu_s,\;\mu_k" anchor="middle" w={90} />
    </Frame>
  );
}

function ForceTable3() {
  return (
    <Frame viewBox="0 0 280 260">
      <circle cx="140" cy="130" r="78" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
      <line x1="50" y1="130" x2="230" y2="130" stroke="#e2e8f0" strokeWidth="1" />
      <line x1="140" y1="40" x2="140" y2="220" stroke="#e2e8f0" strokeWidth="1" />
      <line x1="140" y1="130" x2="218" y2="130" stroke="#1d4ed8" strokeWidth="2" markerEnd="url(#ah-ink)" />
      <line x1="140" y1="130" x2="140" y2="58" stroke="#0f766e" strokeWidth="2" markerEnd="url(#ah-ink)" />
      <line x1="140" y1="130" x2="78" y2="176" stroke="#b91c1c" strokeWidth="2" markerEnd="url(#ah-ink)" />
      <circle cx="140" cy="130" r="4" fill={INK} />
      <FigMath x={228} y={124} math="\vec{F}_1" color="#1d4ed8" w={44} />
      <FigMath x={150} y={50} math="\vec{F}_2" color="#0f766e" w={44} />
      <FigMath x={40} y={192} math="\vec{F}_3" color="#b91c1c" w={44} />
      <FigMath x={140} y={246} math="\text{ring at }O:\ \vec{F}_3\text{ so }\sum\vec{F}=0" anchor="middle" w={240} />
    </Frame>
  );
}

function LoopTheLoop() {
  return (
    <Frame viewBox="0 0 360 220">
      <path
        d="M 40 28 L 40 148 Q 40 168 68 168 L 214 168"
        fill="none"
        stroke={INK}
        strokeWidth="2"
      />
      <circle cx="214" cy="112" r="56" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M 214 168 L 332 168" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="40" cy="36" r="7" fill="#334155" />
      <line x1="52" y1="28" x2="52" y2="168" stroke={MUTED} strokeWidth="1" strokeDasharray="3 3" />
      <FigMath x={60} y={100} math="H" w={28} />
      <line x1="214" y1="112" x2="214" y2="56" stroke={MUTED} strokeWidth="1" />
      <FigMath x={222} y={88} math="R" w={28} />
      <text x="214" y="28" className="fig-label">top</text>
      <text x="180" y="202" className="fig-caption">frictionless track into a vertical loop</text>
    </Frame>
  );
}

function DiskUnwinding() {
  return (
    <Frame viewBox="0 0 300 230">
      <circle cx="150" cy="88" r="48" fill="#e0f2fe" stroke={INK} strokeWidth="1.8" />
      <circle cx="150" cy="88" r="3" fill={INK} />
      <line x1="150" y1="40" x2="150" y2="136" stroke={INK} strokeWidth="1" strokeDasharray="3 3" />
      <FigMath x={162} y={64} math="R" w={28} />
      <FigMath x={198} y={84} math="M,\;I" w={70} />
      <line x1="198" y1="88" x2="198" y2="150" stroke={INK} strokeWidth="1.2" />
      <rect x="186" y="150" width="24" height="26" fill="#fee2e2" stroke={INK} strokeWidth="1.3" />
      <FigMath x={230} y={168} math="m" w={28} />
      <text x="150" y="210" className="fig-caption">solid disk · string wrapped · hanging mass</text>
    </Frame>
  );
}

function XtParticle() {
  return (
    <Frame viewBox="0 0 360 185">
      <line x1="44" y1="146" x2="332" y2="146" stroke={INK} strokeWidth="1.3" markerEnd="url(#ah-ink)" />
      <line x1="44" y1="168" x2="44" y2="24" stroke={INK} strokeWidth="1.3" markerEnd="url(#ah-ink)" />
      <FigMath x={340} y={150} math="t" w={24} />
      <FigMath x={22} y={24} math="x" w={24} />
      {/* Exact quadratic Bézier for x(t) = 4t - t^2: (0,0)->(44,146), apex (2,4)->(164,58), root (4,0)->(284,146), (5,-5)->(314,170) */}
      <line x1="164" y1="58" x2="164" y2="146" stroke={MUTED} strokeWidth="1" strokeDasharray="3 3" />
      <line x1="44" y1="58" x2="164" y2="58" stroke={MUTED} strokeWidth="1" strokeDasharray="3 3" />
      <path d="M 44 146 Q 164 -30 284 146" fill="none" stroke={ACCENT} strokeWidth="2.1" />
      <path d="M 284 146 Q 299 168 314 176" fill="none" stroke={ACCENT} strokeWidth="2.1" strokeDasharray="4 3" />
      <circle cx="164" cy="58" r="4" fill={ACCENT} />
      <text x="44" y="162" textAnchor="end" dx="-5" className="fig-label">0</text>
      <text x="164" y="163" textAnchor="middle" className="fig-label">2.0 s</text>
      <text x="284" y="163" textAnchor="middle" className="fig-label">4.0 s</text>
      <text x="37" y="62" textAnchor="end" className="fig-label">4.0 m</text>
      <FigMath x={190} y={26} math="x(t)=4t-t^2\ \text{(SI)}" anchor="middle" w={180} />
    </Frame>
  );
}

function GliderPulse() {
  return (
    <Frame viewBox="0 0 360 155">
      <defs>
        <ArrowMarker id="ah-n1-blue" color={ACCENT} />
        <ArrowMarker id="ah-n1-green" color="#047857" />
      </defs>
      <line x1="26" y1="104" x2="334" y2="104" stroke={GROUND} strokeWidth="2" />
      <rect x="64" y="72" width="54" height="28" fill="#e0f2fe" stroke={INK} strokeWidth="1.5" />
      <FigMath x={91} y={88} math="m" anchor="middle" w={28} />
      <line x1="118" y1="86" x2="168" y2="86" stroke={ACCENT} strokeWidth="2" markerEnd="url(#ah-n1-blue)" />
      <FigMath x={144} y={72} math="\vec{F}_1\ (\text{burn})" anchor="middle" w={92} color={ACCENT} />

      <rect x="224" y="72" width="54" height="28" fill="#f8fafc" stroke={MUTED} strokeWidth="1.3" strokeDasharray="4 3" />
      <line x1="230" y1="54" x2="282" y2="54" stroke="#047857" strokeWidth="1.9" markerEnd="url(#ah-n1-green)" />
      <FigMath x={256} y={40} math="\vec{v}=\text{const}\ (\Sigma\vec{F}=\vec{0})" anchor="middle" w={148} color="#047857" />

      <line x1="184" y1="62" x2="184" y2="116" stroke={MUTED} strokeWidth="1" strokeDasharray="3 3" />
      <text x="184" y="128" textAnchor="middle" className="fig-label">thruster cutoff</text>
      <text x="180" y="146" className="fig-caption">1D thruster burn · coast zone · retro-brake</text>
    </Frame>
  );
}

function HorizCrate() {
  return (
    <Frame viewBox="0 0 360 150">
      <defs>
        <ArrowMarker id="ah-hc-blue" color={ACCENT} />
        <ArrowMarker id="ah-hc-red" color="#b91c1c" />
      </defs>
      <line x1="24" y1="104" x2="336" y2="104" stroke={GROUND} strokeWidth="2.2" />
      <rect x="122" y="58" width="76" height="46" fill="#e0f2fe" stroke={INK} strokeWidth="1.5" />
      <FigMath x={160} y={82} math="m" anchor="middle" w={32} />
      <line x1="198" y1="80" x2="262" y2="80" stroke={ACCENT} strokeWidth="2" markerEnd="url(#ah-hc-blue)" />
      <FigMath x={232} y={64} math="\vec{F}_{\mathrm{app}}" anchor="middle" w={56} color={ACCENT} />
      <line x1="122" y1="100" x2="76" y2="100" stroke="#b91c1c" strokeWidth="1.8" markerEnd="url(#ah-hc-red)" />
      <FigMath x={96} y={86} math="\vec{f}" anchor="middle" w={28} color="#b91c1c" />
      <FigMath x={180} y={124} math="\mu_s = 0.50,\;\mu_k = 0.30" anchor="middle" w={150} />
      <text x="180" y="142" className="fig-caption">level warehouse floor · static break-away vs steady tow</text>
    </Frame>
  );
}

function StackedBlocksFig() {
  return (
    <Frame viewBox="0 0 360 165">
      <defs>
        <ArrowMarker id="ah-sb-blue" color={ACCENT} />
      </defs>
      <line x1="24" y1="118" x2="336" y2="118" stroke={GROUND} strokeWidth="2.2" />
      <rect x="108" y="80" width="112" height="38" fill="#fce7f3" stroke={INK} strokeWidth="1.5" />
      <rect x="128" y="48" width="72" height="32" fill="#e0f2fe" stroke={INK} strokeWidth="1.5" />
      <FigMath x={164} y={65} math="m_1" anchor="middle" w={36} />
      <FigMath x={164} y={100} math="m_2" anchor="middle" w={36} />
      <line x1="220" y1="99" x2="282" y2="99" stroke={ACCENT} strokeWidth="2" markerEnd="url(#ah-sb-blue)" />
      <FigMath x={252} y={83} math="\vec{F}" anchor="middle" w={32} color={ACCENT} />
      <FigMath x={84} y={68} math="\mu_s,\;\mu_k" anchor="middle" w={68} />
      <text x="180" y="146" className="fig-caption">frictionless floor · rough interface between the blocks</text>
    </Frame>
  );
}

const FIGURES = {
  'glider-pulse': GliderPulse,
  'horiz-crate': HorizCrate,
  'stacked-blocks': StackedBlocksFig,
  'two-stage-motion': TwoStageMotion,
  'hill-crest': HillCrest,
  'flywheel-rim': FlywheelRim,
  'cart-hanger-friction': CartHanger,
  'two-blocks': TwoBlocks,
  'incline-block': InclineBlock,
  'force-table-3': ForceTable3,
  'loop-the-loop': LoopTheLoop,
  'disk-unwinding': DiskUnwinding,
  'x-t-particle': XtParticle,
} as const;

export type ProblemFigureId = keyof typeof FIGURES;

export function ProblemFigure({ id }: { id: ProblemFigureId }) {
  const Fig = FIGURES[id];
  return (
    <div className="problem-figure">
      <Fig />
    </div>
  );
}

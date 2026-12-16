import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Dashboard } from './components/layout/Dashboard';
import Home from './pages/Home';

const ForTeachers = lazy(() => import('./pages/ForTeachers'));
const About = lazy(() => import('./pages/About'));
const SimGuidePage = lazy(() => import('./pages/SimGuidePage'));
const ProblemSetsPage = lazy(() => import('./pages/ProblemSetsPage'));
const InstantaneousVelocity = lazy(() => import('./pages/simulations/InstantaneousVelocity'));
const KinematicsGraphs = lazy(() => import('./pages/simulations/KinematicsGraphs'));
const FrictionAppliedForce = lazy(() => import('./pages/simulations/FrictionAppliedForce'));
const CircularMotion = lazy(() => import('./pages/simulations/CircularMotion'));
const NewtonsThirdLaw = lazy(() => import('./pages/simulations/NewtonsThirdLaw'));
const NewtonsSecondLawCart = lazy(() => import('./pages/simulations/NewtonsSecondLawCart'));
const ForceTableEquilibrium = lazy(() => import('./pages/simulations/ForceTableEquilibrium'));
const NewtonsFirstLaw = lazy(() => import('./pages/simulations/NewtonsFirstLaw'));
const WorkEnergyTrack = lazy(() => import('./pages/simulations/WorkEnergyTrack'));
const FixedAxisRotation = lazy(() => import('./pages/simulations/FixedAxisRotation'));
const RotationalKinematics = lazy(() => import('./pages/simulations/RotationalKinematics'));
const InclinedPlane = lazy(() => import('./pages/simulations/InclinedPlane'));
const StackedBlocks = lazy(() => import('./pages/simulations/StackedBlocks'));

function RouteLoading() {
  return (
    <div className="glass-panel" style={{ padding: '24px', color: 'var(--text-muted)', fontSize: '14px' }}>
      Loading simulation…
    </div>
  );
}

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/" element={<Dashboard />}>
            <Route index element={<Home />} />
            <Route path="for-teachers" element={<ForTeachers />} />
            <Route path="about" element={<About />} />
            <Route path="problems" element={<ProblemSetsPage />} />
            <Route path="guides/:slug" element={<SimGuidePage />} />
            <Route path="simulations/instantaneous-velocity" element={<InstantaneousVelocity />} />
            <Route path="simulations/kinematics-graphs" element={<KinematicsGraphs />} />
            <Route path="simulations/friction" element={<FrictionAppliedForce />} />
            <Route path="simulations/circular-motion" element={<CircularMotion />} />
            <Route path="simulations/newtons-third-law" element={<NewtonsThirdLaw />} />
            <Route path="simulations/newtons-second-law-cart" element={<NewtonsSecondLawCart />} />
            <Route path="simulations/newtons-first-law" element={<NewtonsFirstLaw />} />
            <Route path="simulations/force-table-equilibrium" element={<ForceTableEquilibrium />} />
            <Route path="simulations/inclined-plane" element={<InclinedPlane />} />
            <Route path="simulations/stacked-blocks" element={<StackedBlocks />} />
            <Route path="simulations/work-energy-track" element={<WorkEnergyTrack />} />
            <Route path="simulations/fixed-axis-rotation" element={<FixedAxisRotation />} />
            <Route path="simulations/rotational-kinematics" element={<RotationalKinematics />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;

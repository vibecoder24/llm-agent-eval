/**
 * Main App component with routing
 */
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ProjectProvider } from './contexts/ProjectContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Traces from './pages/Traces';
import TraceDetail from './pages/TraceDetail';
import Prompts from './pages/Prompts';
import TestCases from './pages/TestCases';
import Evaluations from './pages/Evaluations';
import Experiments from './pages/Experiments';
import Documentation from './pages/Documentation';

export default function App() {
  return (
    <ProjectProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="traces" element={<Traces />} />
            <Route path="traces/:traceId" element={<TraceDetail />} />
            <Route path="prompts" element={<Prompts />} />
            <Route path="test-cases" element={<TestCases />} />
            <Route path="evaluations" element={<Evaluations />} />
            <Route path="experiments" element={<Experiments />} />
            <Route path="docs" element={<Documentation />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ProjectProvider>
  );
}

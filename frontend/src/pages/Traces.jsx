/**
 * Traces Page - View and explore execution traces grouped by session
 */
import { useState, useEffect, useMemo, Fragment } from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Badge from '../components/common/Badge';
import { traceService } from '../services/traceService';
import { useProject } from '../contexts/ProjectContext';
import { format } from 'date-fns';

export default function Traces() {
  const { selectedProjectId, selectedProject } = useProject();
  const [traces, setTraces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedSessions, setExpandedSessions] = useState(new Set());

  useEffect(() => {
    loadTraces();
  }, [selectedProjectId]);

  const loadTraces = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await traceService.listTraces({
        skip: 0,
        limit: 100,
        project_id: selectedProjectId
      });
      setTraces(data);
    } catch (err) {
      console.error('Failed to load traces:', err);
      setError(err.message || 'Failed to load traces');
    } finally {
      setLoading(false);
    }
  };

  // Group traces by session_id
  const groupedTraces = useMemo(() => {
    const groups = {};
    traces.forEach((trace) => {
      const sessionId = trace.session_id || 'unknown';
      if (!groups[sessionId]) {
        groups[sessionId] = [];
      }
      groups[sessionId].push(trace);
    });

    // Sort traces within each group by created_at (newest first)
    Object.keys(groups).forEach((sessionId) => {
      groups[sessionId].sort((a, b) => {
        const dateA = new Date(a.created_at || 0);
        const dateB = new Date(b.created_at || 0);
        return dateB - dateA;
      });
    });

    // Convert to array and sort by most recent trace in each group
    return Object.entries(groups)
      .map(([sessionId, sessionTraces]) => ({
        sessionId,
        traces: sessionTraces,
        totalTime: sessionTraces.reduce((sum, t) => sum + (t.execution_time || 0), 0),
        totalSteps: sessionTraces.reduce((sum, t) => sum + (t.execution_trace?.length || 0), 0),
        latestTrace: sessionTraces[0],
        testType: sessionTraces[0]?.test_type || 'single_turn',
      }))
      .sort((a, b) => {
        const dateA = new Date(a.latestTrace?.created_at || 0);
        const dateB = new Date(b.latestTrace?.created_at || 0);
        return dateB - dateA;
      });
  }, [traces]);

  const toggleSession = (sessionId) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400 mb-4">Error: {error}</p>
        <Button onClick={loadTraces}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-content-primary">Traces</h1>
          <p className="text-content-secondary mt-1">View and explore agent execution traces</p>
        </div>
        <Button variant="secondary" onClick={loadTraces}>
          Refresh
        </Button>
      </div>

      <Card>
        {groupedTraces.length === 0 ? (
          <div className="text-center py-12 text-content-secondary">
            <p>No traces found. Run some tests to generate traces.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle w-8"></th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Session ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Turns</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Total Time</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-content-secondary uppercase tracking-wider border-b border-divide-subtle">Actions</th>
                </tr>
              </thead>
              <tbody>
                {groupedTraces.map((group) => {
                  const isExpanded = expandedSessions.has(group.sessionId);
                  const hasMultipleTraces = group.traces.length > 1;

                  return (
                    <Fragment key={group.sessionId}>
                      {/* Main session row */}
                      <tr className={`border-b border-divide-subtle hover:bg-tertiary transition-colors ${hasMultipleTraces ? 'cursor-pointer' : ''}`}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {hasMultipleTraces && (
                            <button
                              onClick={() => toggleSession(group.sessionId)}
                              className="text-content-secondary hover:text-content-primary transition-colors"
                            >
                              <svg
                                className={`w-5 h-5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {hasMultipleTraces ? (
                            <button
                              onClick={() => toggleSession(group.sessionId)}
                              className="text-accent-primary hover:text-accent-primary/80 font-medium text-left transition-colors"
                            >
                              {group.sessionId}
                            </button>
                          ) : (
                            <Link
                              to={`/traces/${group.traces[0]._id || group.traces[0].id}`}
                              className="text-accent-primary hover:text-accent-primary/80 font-medium transition-colors"
                            >
                              {group.sessionId}
                            </Link>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge
                            variant={
                              group.testType === 'persona' ? 'success' :
                              group.testType === 'multi_turn' ? 'warning' : 'default'
                            }
                            size="sm"
                          >
                            {group.testType === 'persona' ? 'Persona' :
                             group.testType === 'multi_turn' ? 'Multi-turn' : 'Single'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-content-secondary">
                          {group.traces.length} {group.traces.length === 1 ? 'turn' : 'turns'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-content-secondary">
                          {group.totalTime.toFixed(2)}s
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-content-tertiary">
                          {group.latestTrace?.created_at
                            ? format(new Date(group.latestTrace.created_at), 'MMM d, HH:mm')
                            : 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {hasMultipleTraces ? (
                            <Button size="sm" variant="secondary" onClick={() => toggleSession(group.sessionId)}>
                              {isExpanded ? 'Collapse' : 'Expand'}
                            </Button>
                          ) : (
                            <Link to={`/traces/${group.traces[0]._id || group.traces[0].id}`}>
                              <Button size="sm" variant="primary">View</Button>
                            </Link>
                          )}
                        </td>
                      </tr>

                      {/* Expanded child traces */}
                      {isExpanded && hasMultipleTraces && group.traces.map((trace, index) => (
                        <tr key={trace._id || trace.id} className="bg-tertiary/50 hover:bg-tertiary border-b border-divide-subtle transition-colors">
                          <td className="px-6 py-3"></td>
                          <td className="px-6 py-3 whitespace-nowrap pl-12">
                            <div className="flex items-center gap-2">
                              <span className="text-content-tertiary">└</span>
                              <Link
                                to={`/traces/${trace._id || trace.id}`}
                                className="text-accent-primary hover:text-accent-primary/80 text-sm transition-colors"
                              >
                                Turn {group.traces.length - index}
                              </Link>
                            </div>
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap text-sm text-content-tertiary">
                            {trace.execution_trace?.length || 0} steps
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap text-sm text-content-tertiary">
                            -
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap text-sm text-content-tertiary">
                            {trace.execution_time?.toFixed(2)}s
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap text-sm text-content-tertiary">
                            {trace.created_at
                              ? format(new Date(trace.created_at), 'HH:mm:ss')
                              : 'N/A'}
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap">
                            <Link to={`/traces/${trace._id || trace.id}`}>
                              <Button size="sm" variant="secondary">View</Button>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

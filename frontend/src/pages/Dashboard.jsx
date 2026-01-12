/**
 * Dashboard Page - Clean rebuild matching reference design
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { statsService } from '../services/statsService';
import { traceService } from '../services/traceService';
import { useProject } from '../contexts/ProjectContext';

export default function Dashboard() {
  const { selectedProjectId, selectedProject } = useProject();
  const [stats, setStats] = useState(null);
  const [recentTraces, setRecentTraces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, [selectedProjectId]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [statsData, tracesData] = await Promise.all([
        statsService.getOverallStats(),
        traceService.listTraces({ skip: 0, limit: 10, project_id: selectedProjectId })
      ]);
      setStats(statsData);
      setRecentTraces(tracesData);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-12 h-12 border-4 border-tertiary border-t-accent-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-secondary border border-divide-subtle rounded-2xl p-8 text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-content-primary mb-2">Error Loading Dashboard</h2>
          <p className="text-content-secondary mb-6">{error}</p>
          <button
            onClick={loadDashboardData}
            className="px-4 py-2 bg-tertiary text-content-primary rounded-lg hover:bg-surface transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 h-full">
      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <h1 className="text-xl md:text-2xl font-bold text-content-primary">Stats</h1>
            <div className="flex gap-2 sm:gap-3">
              <Link to="/test-cases">
                <button className="px-4 md:px-5 py-2.5 bg-accent-primary text-white rounded-lg hover:bg-accent-primary/90 transition-colors text-xs md:text-sm font-medium">
                  Create Test Case
                </button>
              </Link>
              <button
                onClick={loadDashboardData}
                className="px-4 md:px-5 py-2.5 bg-tertiary text-content-primary rounded-lg hover:bg-surface transition-colors text-xs md:text-sm font-medium"
              >
                Refresh
              </button>
            </div>
          </div>
          <p className="text-xs md:text-sm text-content-tertiary">Overview of your agent evaluation system</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
          {/* Total Traces */}
          <div className="relative overflow-hidden rounded-2xl text-white min-h-[140px] md:min-h-[160px] flex flex-col shadow-xl shadow-blue-500/20">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
            <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent"></div>
            <div className="relative z-10 p-4 md:pt-6 md:pl-6">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </div>
            </div>
            <div className="relative z-10 p-4 md:pb-5 md:pl-6 pt-0 mt-auto">
              <p className="text-[10px] font-semibold opacity-80 mb-1 uppercase tracking-wider">Total Traces</p>
              <p className="text-2xl md:text-3xl font-bold">{stats?.total_traces || 0}</p>
            </div>
          </div>

          {/* Test Cases */}
          <div className="relative overflow-hidden rounded-2xl text-white min-h-[140px] md:min-h-[160px] flex flex-col shadow-xl shadow-green-500/20">
            <div className="absolute inset-0 bg-gradient-to-br from-[#84a32e] via-[#6b8e23] to-[#4a5f1a]"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
            <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent"></div>
            <div className="relative z-10 p-4 md:pt-6 md:pl-6">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
            </div>
            <div className="relative z-10 p-4 md:pb-5 md:pl-6 pt-0 mt-auto">
              <p className="text-[10px] font-semibold opacity-80 mb-1 uppercase tracking-wider">Test Cases</p>
              <p className="text-2xl md:text-3xl font-bold">{stats?.total_test_cases || 0}</p>
            </div>
          </div>

          {/* Pass Rate */}
          <div className="relative overflow-hidden rounded-2xl text-white min-h-[140px] md:min-h-[160px] flex flex-col shadow-xl shadow-emerald-500/20">
            <div className="absolute inset-0 bg-gradient-to-br from-[#6d8a5a] via-[#5a6b4a] to-[#3a4b2a]"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
            <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent"></div>
            <div className="relative z-10 p-4 md:pt-6 md:pl-6">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="relative z-10 p-4 md:pb-5 md:pl-6 pt-0 mt-auto">
              <p className="text-[10px] font-semibold opacity-80 mb-1 uppercase tracking-wider">Pass Rate</p>
              <p className="text-2xl md:text-3xl font-bold">{((stats?.overall_pass_rate || 0) * 100).toFixed(1)}%</p>
            </div>
          </div>

          {/* Avg Execution Time */}
          <div className="relative overflow-hidden rounded-2xl text-white min-h-[140px] md:min-h-[160px] flex flex-col shadow-xl shadow-purple-500/20">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-400 via-purple-500 to-purple-700"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
            <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent"></div>
            <div className="relative z-10 p-4 md:pt-6 md:pl-6">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30">
                <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="relative z-10 p-4 md:pb-5 md:pl-6 pt-0 mt-auto">
              <p className="text-[10px] font-semibold opacity-80 mb-1 uppercase tracking-wider">Avg Exec Time</p>
              <p className="text-2xl md:text-3xl font-bold">{(stats?.avg_execution_time || 0).toFixed(2)}s</p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-secondary border border-divide-subtle rounded-2xl mt-6 md:mt-10">
          <div className="px-4 md:px-5 py-3 border-b border-divide-subtle">
            <h2 className="text-sm font-semibold text-content-primary">Quick Actions</h2>
          </div>
          <div className="p-4 md:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
              <Link to="/prompts" className="block group">
                <div className="p-4 bg-tertiary/20 border border-divide rounded-xl hover:border-[#a3e635] hover:bg-tertiary/40 transition-all h-full">
                  <div className="w-9 h-9 rounded-lg bg-tertiary/40 flex items-center justify-center mb-3">
                    <svg className="w-4 h-4 text-content-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <h3 className="font-medium text-content-primary text-sm mb-1">Test Prompts</h3>
                  <p className="text-xs text-content-tertiary">Test different prompt versions and compare results</p>
                </div>
              </Link>

              <Link to="/test-cases" className="block group">
                <div className="p-4 bg-tertiary/20 border border-divide rounded-xl hover:border-[#a3e635] hover:bg-tertiary/40 transition-all h-full">
                  <div className="w-9 h-9 rounded-lg bg-tertiary/40 flex items-center justify-center mb-3">
                    <svg className="w-4 h-4 text-content-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  </div>
                  <h3 className="font-medium text-content-primary text-sm mb-1">Manage Tests</h3>
                  <p className="text-xs text-content-tertiary">Create and organize test cases for your agents</p>
                </div>
              </Link>

              <Link to="/evaluations" className="block group">
                <div className="p-4 bg-tertiary/20 border border-divide rounded-xl hover:border-[#a3e635] hover:bg-tertiary/40 transition-all h-full">
                  <div className="w-9 h-9 rounded-lg bg-tertiary/40 flex items-center justify-center mb-3">
                    <svg className="w-4 h-4 text-content-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <h3 className="font-medium text-content-primary text-sm mb-1">View Evaluations</h3>
                  <p className="text-xs text-content-tertiary">Track performance metrics and trends over time</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar - Activity Feed */}
      <div className="w-full lg:w-64 flex-shrink-0 lg:mr-2">
        <div className="bg-secondary border border-divide-subtle rounded-2xl lg:h-full flex flex-col">
          <div className="px-4 py-3 border-b border-divide-subtle flex-shrink-0">
            <h2 className="text-sm font-semibold text-content-primary">Recent Activity</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-3 max-h-[300px] lg:max-h-none">
            {recentTraces.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-content-tertiary text-center px-4">
                  No traces yet. Run some tests to see activity here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTraces.map((trace) => (
                  <div
                    key={trace.id}
                    className="p-4 bg-tertiary/40 rounded-xl hover:bg-tertiary/60 transition-colors border border-divide-subtle"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-2 h-2 rounded-full bg-[#a3e635] mt-2 flex-shrink-0 shadow-sm shadow-[#a3e635]/50"></div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-content-primary truncate">
                          {trace.session_id || 'Unknown Session'}
                        </h4>
                        <p className="text-xs text-content-tertiary mt-1">
                          {trace.created_at ? format(new Date(trace.created_at), 'MMM d, HH:mm') : 'Unknown'}
                        </p>
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-xs text-content-secondary">
                            {trace.execution_time?.toFixed(2)}s
                          </span>
                          <span className="text-xs text-content-tertiary">
                            {trace.execution_steps?.length || 0} steps
                          </span>
                        </div>
                        <Link to={`/traces/${trace.id}`} className="block mt-3">
                          <button className="w-full px-3 py-1.5 bg-transparent border border-divide text-content-primary rounded-lg hover:border-accent-primary hover:bg-tertiary/30 transition-all text-xs font-medium">
                            View Details
                          </button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

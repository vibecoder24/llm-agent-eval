/**
 * Trace Detail Page - Full visualization of a single trace
 */
import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Badge from '../components/common/Badge';
import FlowGraph from '../components/traces/FlowGraph';
import Timeline from '../components/traces/Timeline';
import NodeDetails from '../components/traces/NodeDetails';
import { traceService } from '../services/traceService';
import { format } from 'date-fns';

export default function TraceDetail() {
  const { traceId } = useParams();
  const navigate = useNavigate();
  const [trace, setTrace] = useState(null);
  const [sessionTraces, setSessionTraces] = useState([]); // All traces in this session
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0); // Current turn in session
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedStepIndex, setSelectedStepIndex] = useState(null);
  const [viewMode, setViewMode] = useState('split'); // 'split', 'graph', 'timeline'
  const [selectedTurn, setSelectedTurn] = useState(null); // For conversation navigation

  useEffect(() => {
    loadTrace();
  }, [traceId]);

  const loadTrace = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await traceService.getTrace(traceId);
      setTrace(data);

      // Load all traces for this session
      if (data.session_id) {
        const allSessionTraces = await traceService.getTracesBySession(data.session_id);
        // Sort by created_at ascending (oldest first = Turn 1)
        const sorted = allSessionTraces.sort((a, b) => {
          const dateA = new Date(a.created_at || 0);
          const dateB = new Date(b.created_at || 0);
          return dateA - dateB;
        });
        setSessionTraces(sorted);
        // Find current trace's index in the sorted list
        const currentIndex = sorted.findIndex(t => (t._id || t.id) === (data._id || data.id));
        setCurrentTurnIndex(currentIndex >= 0 ? currentIndex : 0);
      }
    } catch (err) {
      console.error('Failed to load trace:', err);
      setError(err.message || 'Failed to load trace');
    } finally {
      setLoading(false);
    }
  };

  const handleNodeClick = useCallback((node) => {
    // Map node ID to step index
    if (node.id === 'start') {
      setSelectedStepIndex(-1);
    } else if (node.id === 'end') {
      setSelectedStepIndex(trace?.execution_trace?.length || 0);
    } else if (node.id.startsWith('step-')) {
      const index = parseInt(node.id.replace('step-', ''), 10);
      setSelectedStepIndex(index);
    }
  }, [trace]);

  const handleStepClick = useCallback((index) => {
    setSelectedStepIndex(index);
  }, []);

  const navigateToTurn = (index) => {
    if (index >= 0 && index < sessionTraces.length) {
      const targetTrace = sessionTraces[index];
      const targetId = targetTrace._id || targetTrace.id;
      navigate(`/traces/${targetId}`);
    }
  };

  const getSelectedNodeId = () => {
    if (selectedStepIndex === -1) return 'start';
    if (selectedStepIndex === trace?.execution_trace?.length) return 'end';
    if (selectedStepIndex !== null) return `step-${selectedStepIndex}`;
    return null;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400 mb-4">Error: {error}</p>
        <div className="space-x-3">
          <Button onClick={loadTrace}>Retry</Button>
          <Link to="/traces">
            <Button variant="secondary">Back to Traces</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!trace) {
    return (
      <div className="text-center py-12">
        <p className="text-content-secondary mb-4">Trace not found</p>
        <Link to="/traces">
          <Button variant="secondary">Back to Traces</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 h-full">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Link to="/traces" className="text-content-secondary hover:text-content-primary transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-content-primary">Trace Details</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-content-secondary">
            <span>Session: <code className="bg-tertiary px-2 py-0.5 rounded text-accent-primary">{trace.session_id}</code></span>
            {trace.created_at && (
              <span>{format(new Date(trace.created_at), 'MMM d, yyyy HH:mm:ss')}</span>
            )}
            {trace.prompt_version && (
              <Badge variant="info">v{trace.prompt_version}</Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex border border-divide-subtle rounded-lg overflow-hidden">
            {trace?.conversation_history?.length > 0 && (
              <button
                onClick={() => setViewMode('conversation')}
                className={`px-3 py-1.5 text-sm transition-colors ${
                  viewMode === 'conversation'
                    ? 'bg-accent-primary text-white'
                    : 'bg-tertiary text-content-secondary hover:bg-tertiary/80 hover:text-content-primary'
                }`}
              >
                Conversation
              </button>
            )}
            <button
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 text-sm transition-colors ${trace?.conversation_history?.length > 0 ? 'border-l border-divide-subtle' : ''} ${
                viewMode === 'split'
                  ? 'bg-accent-primary text-white'
                  : 'bg-tertiary text-content-secondary hover:bg-tertiary/80 hover:text-content-primary'
              }`}
            >
              Split
            </button>
            <button
              onClick={() => setViewMode('graph')}
              className={`px-3 py-1.5 text-sm border-l border-divide-subtle transition-colors ${
                viewMode === 'graph'
                  ? 'bg-accent-primary text-white'
                  : 'bg-tertiary text-content-secondary hover:bg-tertiary/80 hover:text-content-primary'
              }`}
            >
              Graph
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-sm border-l border-divide-subtle transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-accent-primary text-white'
                  : 'bg-tertiary text-content-secondary hover:bg-tertiary/80 hover:text-content-primary'
              }`}
            >
              Timeline
            </button>
          </div>
        </div>
      </div>

      {/* Turn Navigator - show when there are multiple traces in session */}
      {sessionTraces.length > 1 && (
        <Card className="!p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-content-primary">Session Turns</span>
              <Badge variant="info" size="sm">{sessionTraces.length} turns</Badge>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigateToTurn(currentTurnIndex - 1)}
                disabled={currentTurnIndex === 0}
                className="px-3 py-1.5 text-sm bg-tertiary text-content-secondary rounded hover:bg-tertiary/80 hover:text-content-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Prev
              </button>
              <div className="flex items-center gap-1">
                {sessionTraces.map((t, idx) => (
                  <button
                    key={t._id || t.id}
                    onClick={() => navigateToTurn(idx)}
                    className={`w-8 h-8 rounded-full text-xs font-medium transition-colors ${
                      idx === currentTurnIndex
                        ? 'bg-accent-primary text-white'
                        : 'bg-tertiary text-content-secondary hover:bg-tertiary/80 hover:text-content-primary'
                    }`}
                    title={`Turn ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
              <button
                onClick={() => navigateToTurn(currentTurnIndex + 1)}
                disabled={currentTurnIndex === sessionTraces.length - 1}
                className="px-3 py-1.5 text-sm bg-tertiary text-content-secondary rounded hover:bg-tertiary/80 hover:text-content-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
              >
                Next
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
          {/* Current turn info */}
          <div className="mt-2 pt-2 border-t border-divide-subtle flex items-center gap-4 text-sm text-content-secondary">
            <span>
              <strong className="text-content-primary">Turn {currentTurnIndex + 1}:</strong> {trace?.user_message?.substring(0, 100)}{trace?.user_message?.length > 100 ? '...' : ''}
            </span>
          </div>
        </Card>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="!p-4">
          <div className="text-2xl font-bold text-blue-400">{trace.execution_trace?.length || 0}</div>
          <div className="text-sm text-content-secondary">Steps</div>
        </Card>
        <Card className="!p-4">
          <div className="text-2xl font-bold text-green-400">{trace.execution_time?.toFixed(2)}s</div>
          <div className="text-sm text-content-secondary">Execution Time</div>
        </Card>
        <Card className="!p-4">
          <div className="text-2xl font-bold text-purple-400">
            {Object.keys(trace.intent_state?.collected_fields || {}).length}
          </div>
          <div className="text-sm text-content-secondary">Fields Collected</div>
        </Card>
        <Card className="!p-4">
          <div className="text-2xl font-bold text-orange-400">
            {trace.intent_state?.missing_fields?.length || 0}
          </div>
          <div className="text-sm text-content-secondary">Missing Fields</div>
        </Card>
      </div>

      {/* Main Content */}
      <div className="flex gap-4" style={{ height: 'calc(100vh - 320px)' }}>
        {/* Conversation View */}
        {viewMode === 'conversation' && trace?.conversation_history && (
          <div className="flex-1 flex gap-4">
            {/* Conversation Thread */}
            <Card className="flex-1 overflow-y-auto" title={`Conversation (${trace.conversation_history.length} turns)`}>
              <div className="space-y-4">
                {trace.conversation_history.map((turn, index) => (
                  <div
                    key={turn.turn}
                    className={`rounded-lg border transition-colors cursor-pointer ${
                      selectedTurn === index
                        ? 'border-accent-primary bg-accent-primary/10'
                        : 'border-divide-subtle hover:border-divide-primary'
                    }`}
                    onClick={() => setSelectedTurn(index)}
                  >
                    {/* Turn Header */}
                    <div className="px-4 py-2 border-b border-divide-subtle bg-tertiary rounded-t-lg flex items-center justify-between">
                      <span className="text-sm font-medium text-content-primary">Turn {turn.turn}</span>
                      <span className="text-xs text-content-tertiary">
                        {Object.keys(turn.collected_fields || {}).length} fields collected
                      </span>
                    </div>

                    {/* User Message */}
                    <div className="p-4 border-b border-divide-subtle">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                          <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-medium text-blue-400 mb-1">User</div>
                          <div className="text-sm text-content-primary whitespace-pre-wrap">{turn.user_message}</div>
                        </div>
                      </div>
                    </div>

                    {/* Assistant Message */}
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                          <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-medium text-green-400 mb-1">Agent</div>
                          <div className="text-sm text-content-primary whitespace-pre-wrap">{turn.assistant_message}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Turn Details Sidebar */}
            <Card className="w-80 overflow-y-auto" title="Turn Details">
              {selectedTurn !== null && trace.conversation_history[selectedTurn] ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-content-tertiary mb-1">Turn</div>
                    <div className="text-lg font-bold text-content-primary">
                      {trace.conversation_history[selectedTurn].turn} of {trace.conversation_history.length}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-content-tertiary mb-2">Fields Collected After This Turn</div>
                    {Object.entries(trace.conversation_history[selectedTurn].collected_fields || {}).length > 0 ? (
                      <div className="space-y-2">
                        {Object.entries(trace.conversation_history[selectedTurn].collected_fields).map(([key, value]) => (
                          <div key={key} className="bg-tertiary rounded p-2">
                            <div className="text-xs font-medium text-content-secondary">{key}</div>
                            <div className="text-sm text-content-primary break-all">
                              {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-sm text-content-tertiary italic">No fields collected yet</div>
                    )}
                  </div>

                  {/* Navigation */}
                  <div className="flex gap-2 pt-4 border-t border-divide-subtle">
                    <button
                      onClick={() => setSelectedTurn(Math.max(0, selectedTurn - 1))}
                      disabled={selectedTurn === 0}
                      className="flex-1 px-3 py-2 text-sm bg-tertiary text-content-secondary rounded hover:bg-tertiary/80 hover:text-content-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      ← Previous
                    </button>
                    <button
                      onClick={() => setSelectedTurn(Math.min(trace.conversation_history.length - 1, selectedTurn + 1))}
                      disabled={selectedTurn === trace.conversation_history.length - 1}
                      className="flex-1 px-3 py-2 text-sm bg-tertiary text-content-secondary rounded hover:bg-tertiary/80 hover:text-content-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-content-tertiary text-center py-8">
                  Click on a turn to see details
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Graph View */}
        {(viewMode === 'split' || viewMode === 'graph') && (
          <Card
            className={`${viewMode === 'split' ? 'flex-1' : 'w-full'} !p-0 overflow-hidden`}
            title="Execution Flow"
            noPadding
          >
            <div className="h-full w-full" style={{ minHeight: '400px' }}>
              <FlowGraph
                trace={trace}
                onNodeClick={handleNodeClick}
                selectedNodeId={getSelectedNodeId()}
                onStepSelect={handleStepClick}
                selectedStepIndex={selectedStepIndex}
              />
            </div>
          </Card>
        )}

        {/* Timeline View */}
        {(viewMode === 'split' || viewMode === 'timeline') && (
          <Card
            className={`${viewMode === 'split' ? 'w-80' : 'w-96'} overflow-y-auto`}
            title="Timeline"
          >
            <Timeline
              trace={trace}
              selectedStepIndex={selectedStepIndex}
              onStepClick={handleStepClick}
            />
          </Card>
        )}

        {/* Node Details */}
        {selectedStepIndex !== null && (
          <Card className="w-80 overflow-y-auto" title="Details">
            <NodeDetails
              trace={trace}
              selectedStepIndex={selectedStepIndex}
            />
          </Card>
        )}
      </div>
    </div>
  );
}

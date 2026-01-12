/**
 * Flow graph component for visualizing agent architecture and execution flow
 */
import { useCallback, useMemo, useState, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  EdgeLabelRenderer,
  BaseEdge,
  getBezierPath,
} from '@xyflow/react';
import { nodeTypes } from './AgentNode';
import '@xyflow/react/dist/style.css';

/**
 * Custom edge with step labels
 * Uses offset positioning to avoid overlap between forward and return edges
 * Supports highlighting when a step is selected from Timeline
 */
function CustomEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}) {
  const [hoveredStep, setHoveredStep] = useState(null);
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const isActive = data?.active;
  const isReturnEdge = data?.isReturnEdge;
  const selectedStepIndex = data?.selectedStepIndex;

  // Check if any step on this edge is selected or hovered
  const hasSelectedStep = data?.steps?.some(s => s.stepNumber - 1 === selectedStepIndex);
  const hasHoveredStep = hoveredStep !== null;
  const isHighlighted = hasSelectedStep || hasHoveredStep;

  const strokeColor = isActive ? (data?.color || '#22c55e') : '#374151';
  const strokeWidth = isHighlighted ? 4 : (isActive ? 2.5 : 1);
  const opacity = isHighlighted ? 1 : (isActive ? 1 : 0.2);
  const glowFilter = isHighlighted ? `drop-shadow(0 0 6px ${strokeColor})` : 'none';

  // Offset labels for return edges to avoid overlap with forward edges
  const labelOffset = isReturnEdge ? 30 : 0;
  const adjustedLabelY = labelY + labelOffset;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          strokeDasharray: isActive ? 'none' : '4,4',
          filter: glowFilter,
          transition: 'stroke-width 0.2s, filter 0.2s',
        }}
      />
      {/* Step labels on active edges */}
      {isActive && data?.steps && data.steps.length > 0 && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${adjustedLabelY}px)`,
              pointerEvents: 'all',
              zIndex: 1000,
            }}
            className="flex flex-col gap-1"
          >
            {data.steps.map((step, idx) => {
              const isStepSelected = step.stepNumber - 1 === selectedStepIndex;
              const isStepHovered = hoveredStep === idx;

              return (
                <button
                  key={idx}
                  onClick={() => step.onStepClick?.()}
                  onMouseEnter={() => setHoveredStep(idx)}
                  onMouseLeave={() => setHoveredStep(null)}
                  className={`px-2 py-1 rounded text-xs shadow-lg transition-all cursor-pointer whitespace-nowrap ${
                    isStepSelected || isStepHovered
                      ? 'bg-accent-primary text-white border-2 border-accent-primary scale-110'
                      : 'bg-secondary border border-divide-subtle hover:bg-tertiary hover:border-accent-primary'
                  }`}
                  style={{
                    boxShadow: isStepSelected || isStepHovered
                      ? `0 0 12px ${data?.color || '#22c55e'}`
                      : undefined,
                  }}
                >
                  <span className={isStepSelected || isStepHovered ? 'font-bold' : 'text-accent-primary font-semibold'}>
                    Step {step.stepNumber}
                  </span>
                  {step.label && (
                    <span className={isStepSelected || isStepHovered ? 'ml-1 opacity-90' : 'text-content-tertiary ml-1'}>
                      • {step.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </EdgeLabelRenderer>
      )}
      {/* Static label for inactive edges */}
      {!isActive && data?.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${adjustedLabelY}px)`,
              pointerEvents: 'none',
            }}
            className="px-2 py-0.5 rounded text-[10px] text-content-tertiary bg-secondary/50 border border-divide-subtle/30"
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const edgeTypes = {
  custom: CustomEdge,
};

/**
 * Define the agent architecture - wider layout to prevent overlap
 */
const AGENT_ARCHITECTURE = {
  nodes: [
    { id: 'user-input', label: 'User Input', type: 'START', x: 400, y: 0 },
    { id: 'orchestrator', label: 'Orchestrator', type: 'Orchestrator', x: 400, y: 180 },
    { id: 'multi-field-extractor', label: 'MultiFieldExtractor', type: 'MultiFieldExtractor', x: 0, y: 400 },
    { id: 'field-prioritizer', label: 'FieldPrioritizer', type: 'FieldPrioritizer', x: 400, y: 400 },
    { id: 'question-generator', label: 'QuestionGenerator', type: 'QuestionGenerator', x: 800, y: 400 },
    { id: 'response-generator', label: 'ResponseGenerator', type: 'ResponseGenerator', x: 550, y: 620 },
    { id: 'response', label: 'Response', type: 'END', x: 550, y: 820 },
  ],
  edges: [
    { id: 'e-input-orch', source: 'user-input', target: 'orchestrator', label: 'Start' },
    { id: 'e-orch-mfe', source: 'orchestrator', target: 'multi-field-extractor', label: 'Extract' },
    { id: 'e-orch-fp', source: 'orchestrator', target: 'field-prioritizer', label: 'Prioritize' },
    { id: 'e-orch-qg', source: 'orchestrator', target: 'question-generator', label: 'Ask Question' },
    { id: 'e-orch-rg', source: 'orchestrator', target: 'response-generator', label: 'Respond' },
    { id: 'e-mfe-orch', source: 'multi-field-extractor', target: 'orchestrator', label: 'Return' },
    { id: 'e-fp-orch', source: 'field-prioritizer', target: 'orchestrator', label: 'Return' },
    { id: 'e-qg-orch', source: 'question-generator', target: 'orchestrator', label: 'Return' },
    { id: 'e-rg-resp', source: 'response-generator', target: 'response', label: 'Output' },
  ],
};

/**
 * Map node names from trace to architecture node IDs
 */
function normalizeNodeName(nodeName) {
  const mapping = {
    'Orchestrator': 'orchestrator',
    'Supervisor': 'orchestrator',
    'MultiFieldExtractor': 'multi-field-extractor',
    'Extractor': 'multi-field-extractor',
    'FieldPrioritizer': 'field-prioritizer',
    'Prioritizer': 'field-prioritizer',
    'QuestionGenerator': 'question-generator',
    'QuestionAgent': 'question-generator',
    'ResponseGenerator': 'response-generator',
    'Response': 'response-generator',
    'FINISH': 'response-generator',
    'END': 'response-generator',
    '__end__': 'response-generator',
  };
  return mapping[nodeName] || nodeName.toLowerCase().replace(/\s+/g, '-');
}

/**
 * Get short label for a step
 */
function getStepLabel(step) {
  if (step.newly_extracted && step.newly_extracted.length > 0) {
    return step.newly_extracted[0];
  }
  if (step.current_field) {
    return step.current_field;
  }
  return null;
}

/**
 * Analyze execution trace to determine which edges were used and which steps
 * Steps are placed on OUTGOING edges based on routing decisions (next_node)
 */
function analyzeExecution(trace, onStepClick) {
  if (!trace || !trace.execution_trace || trace.execution_trace.length === 0) {
    return { edgeSteps: {}, nodeUsage: {} };
  }

  const edgeSteps = {};
  const nodeUsage = {};
  const steps = trace.execution_trace;

  // Always mark user-input and response as used
  nodeUsage['user-input'] = 1;
  nodeUsage['response'] = 1;

  // Mark edge from user-input to first step's node as active (no step label needed)
  const firstNodeId = normalizeNodeName(steps[0].node);
  const inputEdge = `user-input->${firstNodeId}`;
  if (!edgeSteps[inputEdge]) {
    edgeSteps[inputEdge] = [];
  }

  // Count node visits and place steps on outgoing edges
  steps.forEach((step, index) => {
    const currentNodeId = normalizeNodeName(step.node);
    nodeUsage[currentNodeId] = (nodeUsage[currentNodeId] || 0) + 1;

    // Place step on the OUTGOING edge (based on next_node or return to orchestrator)
    if (step.next_node) {
      // This step has a routing decision - place step on outgoing edge
      const nextNodeId = normalizeNodeName(step.next_node);
      const routingEdge = `${currentNodeId}->${nextNodeId}`;

      if (!edgeSteps[routingEdge]) {
        edgeSteps[routingEdge] = [];
      }

      edgeSteps[routingEdge].push({
        stepNumber: index + 1,
        step: step,
        label: getStepLabel(step),
        onStepClick: () => onStepClick?.(index, step),
      });
    } else if (currentNodeId !== 'orchestrator') {
      // Non-orchestrator step without explicit next_node - assume return to orchestrator
      const returnEdge = `${currentNodeId}->orchestrator`;

      if (!edgeSteps[returnEdge]) {
        edgeSteps[returnEdge] = [];
      }

      edgeSteps[returnEdge].push({
        stepNumber: index + 1,
        step: step,
        label: getStepLabel(step),
        onStepClick: () => onStepClick?.(index, step),
      });
    }
  });

  // Final edge to response-generator and response
  const lastStep = steps[steps.length - 1];
  const lastNodeId = normalizeNodeName(lastStep.node);

  // If last step routes to ResponseGenerator, mark that edge
  if (lastStep.next_node === 'ResponseGenerator' || lastStep.next_node === 'response-generator') {
    nodeUsage['response-generator'] = 1;
    const responseEdge = 'response-generator->response';
    if (!edgeSteps[responseEdge]) {
      edgeSteps[responseEdge] = [];
    }
  }

  return { edgeSteps, nodeUsage };
}

/**
 * Get color for edge based on type
 */
function getEdgeColor(sourceId, targetId) {
  if (targetId === 'multi-field-extractor' || sourceId === 'multi-field-extractor') {
    return '#22c55e'; // Green for extraction
  }
  if (targetId === 'question-generator' || sourceId === 'question-generator') {
    return '#3b82f6'; // Blue for questions
  }
  if (targetId === 'response-generator' || targetId === 'response' || sourceId === 'response-generator') {
    return '#f59e0b'; // Orange for response
  }
  if (targetId === 'field-prioritizer' || sourceId === 'field-prioritizer') {
    return '#06b6d4'; // Cyan for prioritization
  }
  return '#a855f7'; // Purple for orchestrator
}

/**
 * Build nodes and edges for the architecture view with execution overlay
 * Combines steps from forward and return edges to avoid overlap
 */
function buildArchitectureWithExecution(trace, onStepClick, selectedStepIndex) {
  const { edgeSteps, nodeUsage } = analyzeExecution(trace, onStepClick);

  // Build nodes with execution info
  const nodes = AGENT_ARCHITECTURE.nodes.map((archNode) => ({
    id: archNode.id,
    type: 'agentNode',
    position: { x: archNode.x, y: archNode.y },
    data: {
      label: archNode.label,
      nodeType: archNode.type,
      visitCount: nodeUsage[archNode.id] || 0,
      isActive: (nodeUsage[archNode.id] || 0) > 0,
      message: archNode.id === 'user-input' ? trace?.user_message :
               archNode.id === 'response' ? trace?.assistant_message : null,
    },
  }));

  // Build edges with step info - combine forward and return steps
  const edges = AGENT_ARCHITECTURE.edges.map((archEdge) => {
    const edgeKey = `${archEdge.source}->${archEdge.target}`;
    const reverseKey = `${archEdge.target}->${archEdge.source}`;

    // Get steps for this edge direction only (not reverse)
    const forwardSteps = edgeSteps[edgeKey] || [];

    // For return edges (agent->orchestrator), show the agent's output step
    // For forward edges (orchestrator->agent), show the routing step
    const isReturnEdge = archEdge.target === 'orchestrator';
    const steps = forwardSteps;
    const isActive = steps.length > 0 || (edgeSteps[reverseKey]?.length > 0);

    return {
      id: archEdge.id,
      source: archEdge.source,
      target: archEdge.target,
      type: 'custom',
      data: {
        label: archEdge.label,
        steps: steps.map(s => ({
          ...s,
          onStepClick: s.onStepClick,
        })),
        active: isActive,
        color: getEdgeColor(archEdge.source, archEdge.target),
        isReturnEdge,
        onStepClick,
        selectedStepIndex,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isActive ? getEdgeColor(archEdge.source, archEdge.target) : '#374151',
        width: 15,
        height: 15,
      },
    };
  });

  return { nodes, edges };
}

export default function FlowGraph({ trace, onNodeClick, selectedNodeId, onStepSelect, selectedStepIndex }) {
  const [selectedStep, setSelectedStep] = useState(null);

  const handleStepClick = useCallback((stepIndex, step) => {
    setSelectedStep(stepIndex);
    if (onStepSelect) {
      onStepSelect(stepIndex, step);
    }
  }, [onStepSelect]);

  // Use the prop if provided, otherwise use internal state
  const effectiveSelectedStep = selectedStepIndex !== undefined ? selectedStepIndex : selectedStep;

  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildArchitectureWithExecution(trace, handleStepClick, effectiveSelectedStep),
    [trace, handleStepClick, effectiveSelectedStep]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Update edges when selectedStepIndex changes
  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Update nodes when trace changes
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  const handleNodeClick = useCallback(
    (event, node) => {
      if (onNodeClick) {
        onNodeClick(node);
      }
    },
    [onNodeClick]
  );

  // Update selected state on nodes
  const nodesWithSelection = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        selected: node.id === selectedNodeId,
        data: {
          ...node.data,
          selected: node.id === selectedNodeId,
        },
      })),
    [nodes, selectedNodeId]
  );

  if (!trace) {
    return (
      <div className="h-full flex items-center justify-center bg-tertiary rounded-lg">
        <p className="text-content-secondary">No trace data to display</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={nodesWithSelection}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.4}
        maxZoom={1.5}
        defaultEdgeOptions={{
          type: 'custom',
        }}
      >
        <Background color="#374151" gap={24} size={1} />
        <Controls
          className="!bg-secondary !border-divide-subtle !rounded-lg [&>button]:!bg-tertiary [&>button]:!border-divide-subtle [&>button]:!text-content-secondary [&>button:hover]:!bg-tertiary/80"
        />
        <MiniMap
          nodeColor={(node) => {
            if (!node.data?.isActive) return '#374151';
            switch (node.data?.nodeType) {
              case 'Orchestrator':
                return '#a855f7';
              case 'QuestionGenerator':
                return '#3b82f6';
              case 'MultiFieldExtractor':
                return '#22c55e';
              case 'ResponseGenerator':
                return '#f59e0b';
              case 'FieldPrioritizer':
                return '#06b6d4';
              case 'START':
                return '#6366f1';
              case 'END':
                return '#f59e0b';
              default:
                return '#6b7280';
            }
          }}
          maskColor="rgba(0, 0, 0, 0.7)"
          className="!bg-secondary !border-divide-subtle !rounded-lg"
          pannable
          zoomable
        />
      </ReactFlow>
    </div>
  );
}

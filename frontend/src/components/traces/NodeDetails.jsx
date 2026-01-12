/**
 * Node details panel for displaying selected node information
 */
import { format } from 'date-fns';
import Badge from '../common/Badge';

import { useState, useEffect } from 'react';

/**
 * Agent descriptions and their purposes
 */
const AGENT_INFO = {
  Orchestrator: {
    icon: '🎯',
    description: 'Central coordinator that analyzes context and routes to the appropriate agent',
    role: 'Decides which agent should handle the next step based on current state',
  },
  Supervisor: {
    icon: '🎯',
    description: 'Central coordinator that analyzes context and routes to the appropriate agent',
    role: 'Decides which agent should handle the next step based on current state',
  },
  MultiFieldExtractor: {
    icon: '📋',
    description: 'Extracts structured data from user messages',
    role: 'Parses user input to identify and extract permit-related information',
  },
  Extractor: {
    icon: '📋',
    description: 'Extracts structured data from user messages',
    role: 'Parses user input to identify and extract information',
  },
  FieldPrioritizer: {
    icon: '🔢',
    description: 'Determines which missing fields to ask about next',
    role: 'Prioritizes fields based on importance and conversation flow',
  },
  QuestionGenerator: {
    icon: '❓',
    description: 'Creates natural clarifying questions for users',
    role: 'Generates questions to collect missing required information',
  },
  QuestionAgent: {
    icon: '❓',
    description: 'Creates natural clarifying questions for users',
    role: 'Generates questions to collect missing required information',
  },
  ResponseGenerator: {
    icon: '💬',
    description: 'Generates the final response to send to the user',
    role: 'Composes the assistant message based on collected data and context',
  },
};

/**
 * Generate human-readable explanation of why routing happened
 */
function getRoutingReason(step, trace) {
  const node = step.node;
  const nextNode = step.next_node;
  const missingCount = step.missing_count;
  const newlyExtracted = step.newly_extracted || [];

  if (node === 'Orchestrator' || node === 'Supervisor') {
    if (nextNode === 'MultiFieldExtractor' || nextNode === 'Extractor') {
      return 'User message may contain extractable information. Routing to extract structured data.';
    }
    if (nextNode === 'FieldPrioritizer') {
      return `${missingCount} fields still missing. Routing to determine which field to ask about next.`;
    }
    if (nextNode === 'QuestionGenerator' || nextNode === 'QuestionAgent') {
      const field = step.current_field || 'required field';
      return `Need to ask user about "${field}". Routing to generate a clarifying question.`;
    }
    if (nextNode === 'ResponseGenerator') {
      if (missingCount === 0) {
        return 'All required fields collected. Ready to generate final response.';
      }
      return 'Generating response for user with current information.';
    }
  }

  if (node === 'MultiFieldExtractor' || node === 'Extractor') {
    if (newlyExtracted.length > 0) {
      return `Successfully extracted: ${newlyExtracted.join(', ')}. Returning to orchestrator.`;
    }
    return 'No new fields could be extracted from the message. Returning to orchestrator.';
  }

  if (node === 'FieldPrioritizer') {
    if (step.current_field) {
      return `Determined "${step.current_field}" is the highest priority field to collect next.`;
    }
    return 'Analyzed missing fields to determine next priority.';
  }

  if (node === 'QuestionGenerator' || node === 'QuestionAgent') {
    return 'Generated clarifying question for the user.';
  }

  return null;
}

/**
 * Get action summary for the step
 */
function getActionSummary(step) {
  const node = step.node;
  const newlyExtracted = step.newly_extracted || [];

  if (node === 'Orchestrator' || node === 'Supervisor') {
    return `Analyzed state and routed to ${step.next_node || 'next agent'}`;
  }

  if (node === 'MultiFieldExtractor' || node === 'Extractor') {
    if (newlyExtracted.length > 0) {
      return `Extracted ${newlyExtracted.length} field(s): ${newlyExtracted.join(', ')}`;
    }
    return 'Attempted extraction (no new fields found)';
  }

  if (node === 'FieldPrioritizer') {
    if (step.current_field) {
      return `Selected "${step.current_field}" as next priority field`;
    }
    return 'Analyzed field priorities';
  }

  if (node === 'QuestionGenerator' || node === 'QuestionAgent') {
    return 'Generated question for user';
  }

  if (node === 'ResponseGenerator') {
    return 'Generated final response';
  }

  return `${node} executed`;
}

export default function NodeDetails({ trace, selectedStepIndex }) {
  const [showMissingFields, setShowMissingFields] = useState(false);

  // Reset expanded state when step changes
  useEffect(() => {
    setShowMissingFields(false);
  }, [selectedStepIndex]);

  if (!trace) {
    return (
      <div className="p-4 text-content-secondary text-center">
        Select a node to view details
      </div>
    );
  }

  // Handle start node
  if (selectedStepIndex === -1) {
    return (
      <div className="space-y-4">
        <div className="border-b border-divide-subtle pb-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">▶️</span>
            <h3 className="text-lg font-semibold text-content-primary">User Input</h3>
          </div>
          <p className="text-sm text-content-secondary mt-1">Initial user message</p>
        </div>

        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Message</h4>
          <div className="bg-tertiary rounded-lg p-3 text-sm text-content-primary">
            {trace.user_message}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Session</h4>
          <code className="text-xs bg-tertiary text-accent-primary px-2 py-1 rounded">
            {trace.session_id}
          </code>
        </div>
      </div>
    );
  }

  // Handle end node
  if (selectedStepIndex === trace.execution_trace?.length) {
    return (
      <div className="space-y-4">
        <div className="border-b border-divide-subtle pb-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">🏁</span>
            <h3 className="text-lg font-semibold text-content-primary">Response</h3>
          </div>
          <p className="text-sm text-content-secondary mt-1">Final assistant response</p>
        </div>

        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Message</h4>
          <div className="bg-tertiary rounded-lg p-3 text-sm text-content-primary whitespace-pre-wrap max-h-48 overflow-y-auto">
            {trace.assistant_message}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Execution Summary</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="bg-blue-900/30 border border-blue-500/30 rounded p-2">
              <div className="text-blue-400 font-medium">{trace.execution_time?.toFixed(2)}s</div>
              <div className="text-xs text-content-tertiary">Total Time</div>
            </div>
            <div className="bg-green-900/30 border border-green-500/30 rounded p-2">
              <div className="text-green-400 font-medium">{trace.execution_trace?.length || 0}</div>
              <div className="text-xs text-content-tertiary">Steps</div>
            </div>
          </div>
        </div>

        {trace.intent_state && (
          <div className="border-t border-divide-subtle pt-3">
            <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Final State</h4>
            <div className="space-y-3">
              <div>
                <div className="text-xs text-content-tertiary mb-1">Collected Fields</div>
                <div className="flex flex-wrap gap-1">
                  {Object.keys(trace.intent_state.collected_fields || {}).length > 0 ? (
                    Object.keys(trace.intent_state.collected_fields || {}).map((field) => (
                      <Badge key={field} variant="success" size="sm">
                        {field}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-content-tertiary text-sm">None collected</span>
                  )}
                </div>
              </div>
              {trace.intent_state.missing_fields?.length > 0 && (
                <div>
                  <div className="text-xs text-content-tertiary mb-1">Missing Fields</div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                    {trace.intent_state.missing_fields.slice(0, 10).map((field) => (
                      <Badge key={field} variant="warning" size="sm">
                        {field}
                      </Badge>
                    ))}
                    {trace.intent_state.missing_fields.length > 10 && (
                      <span className="text-content-tertiary text-xs">
                        +{trace.intent_state.missing_fields.length - 10} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Handle execution step
  const step = trace.execution_trace?.[selectedStepIndex];
  if (!step) {
    return (
      <div className="p-4 text-content-secondary text-center">
        Select a node to view details
      </div>
    );
  }

  const agentInfo = AGENT_INFO[step.node] || { icon: '⚙️', description: 'Agent node', role: 'Executes task' };
  const routingReason = getRoutingReason(step, trace);
  const actionSummary = getActionSummary(step);

  return (
    <div className="space-y-4">
      {/* Header with agent info */}
      <div className="border-b border-divide-subtle pb-3">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl">{agentInfo.icon}</span>
          <h3 className="text-lg font-semibold text-content-primary">{step.node}</h3>
        </div>
        <p className="text-xs text-content-tertiary">
          Step {selectedStepIndex + 1} of {trace.execution_trace.length}
        </p>
        <p className="text-sm text-content-secondary mt-2">{agentInfo.description}</p>
      </div>

      {/* What happened - Action Summary */}
      <div className="bg-tertiary rounded-lg p-3">
        <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">What Happened</h4>
        <p className="text-sm text-content-primary font-medium">{actionSummary}</p>
      </div>

      {/* Timestamp */}
      {step.timestamp && (
        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">Timestamp</h4>
          <div className="text-sm text-content-secondary">
            {format(new Date(step.timestamp), 'MMM d, yyyy HH:mm:ss.SSS')}
          </div>
        </div>
      )}

      {/* Processing Field */}
      {step.current_field && (
        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">Current Field</h4>
          <Badge variant="info">{step.current_field}</Badge>
        </div>
      )}

      {/* Newly Extracted Fields */}
      {step.newly_extracted && step.newly_extracted.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">Extracted Data</h4>
          <div className="flex flex-wrap gap-1">
            {step.newly_extracted.map((field, i) => (
              <Badge key={i} variant="success" size="sm">
                +{field}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Missing Fields */}
      <div>
        <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">Missing Fields</h4>
        <div className="text-sm">
          {step.missing_count > 0 ? (
            <div>
              <button
                onClick={() => setShowMissingFields(!showMissingFields)}
                className="text-orange-400 hover:text-orange-300 hover:underline cursor-pointer flex items-center gap-1"
              >
                {step.missing_count} fields remaining
                <svg
                  className={`w-4 h-4 transition-transform ${showMissingFields ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {showMissingFields && trace.intent_state?.missing_fields?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2 max-h-48 overflow-y-auto">
                  {trace.intent_state.missing_fields.map((field) => (
                    <Badge key={field} variant="warning" size="sm">
                      {field}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <span className="text-green-400">All fields collected</span>
          )}
        </div>
      </div>

      {/* Routing Decision with Reason */}
      {step.next_node && (
        <div className="border-t border-divide-subtle pt-3">
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-2">Routing Decision</h4>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-content-tertiary">→</span>
            <Badge variant="default">{step.next_node}</Badge>
          </div>
          {routingReason && (
            <div className="bg-tertiary rounded-lg p-2 mt-2">
              <p className="text-xs text-content-secondary italic">{routingReason}</p>
            </div>
          )}
        </div>
      )}

      {/* Message Output */}
      {step.message && (
        <div className="border-t border-divide-subtle pt-3">
          <h4 className="text-xs font-medium text-content-tertiary uppercase tracking-wide mb-1">Generated Output</h4>
          <div className="bg-tertiary rounded-lg p-3 text-sm text-content-primary whitespace-pre-wrap max-h-48 overflow-y-auto">
            {step.message}
          </div>
        </div>
      )}
    </div>
  );
}

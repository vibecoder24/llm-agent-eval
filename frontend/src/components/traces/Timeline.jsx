/**
 * Timeline component for displaying execution steps
 */
import { format } from 'date-fns';

const nodeIcons = {
  Supervisor: '🎯',
  Orchestrator: '🎯',
  QuestionAgent: '❓',
  QuestionGenerator: '❓',
  MultiFieldExtractor: '📋',
  Extractor: '📋',
  FieldPrioritizer: '🔢',
  ResponseGenerator: '💬',
  END: '🏁',
  START: '▶️',
};

export default function Timeline({ trace, selectedStepIndex, onStepClick }) {
  if (!trace || !trace.execution_trace) {
    return (
      <div className="p-4 text-content-secondary text-center">
        No execution steps to display
      </div>
    );
  }

  const steps = trace.execution_trace;

  return (
    <div className="p-4 space-y-1">
      <h3 className="text-sm font-semibold text-orange-400 mb-4">
        Execution Timeline ({steps.length} steps)
      </h3>

      {/* Start */}
      <div
        className={`relative pl-8 pb-4 cursor-pointer transition-colors rounded ${
          selectedStepIndex === -1 ? 'bg-accent-primary/10 -mx-4 px-4' : 'hover:bg-tertiary'
        }`}
        onClick={() => onStepClick?.(-1)}
      >
        <div className="absolute left-0 top-0 w-6 h-6 rounded-full bg-indigo-500/30 border border-indigo-500 flex items-center justify-center text-sm">
          ▶️
        </div>
        <div className="absolute left-[11px] top-6 w-0.5 h-full bg-divide-subtle" />
        <div className="text-sm font-medium text-content-primary">User Input</div>
        <p className="text-xs text-content-tertiary line-clamp-2 mt-1">
          {trace.user_message}
        </p>
      </div>

      {/* Steps */}
      {steps.map((step, index) => {
        const isSelected = selectedStepIndex === index;
        const icon = nodeIcons[step.node] || '⚙️';

        return (
          <div
            key={index}
            className={`relative pl-8 pb-4 cursor-pointer transition-colors rounded ${
              isSelected ? 'bg-accent-primary/10 -mx-4 px-4' : 'hover:bg-tertiary'
            }`}
            onClick={() => onStepClick?.(index)}
          >
            {/* Timeline connector */}
            <div
              className={`absolute left-0 top-0 w-6 h-6 rounded-full flex items-center justify-center text-sm border ${
                isSelected
                  ? 'bg-accent-primary text-white border-accent-primary'
                  : 'bg-tertiary border-divide-subtle'
              }`}
            >
              {icon}
            </div>
            {index < steps.length - 1 && (
              <div className="absolute left-[11px] top-6 w-0.5 h-full bg-divide-subtle" />
            )}

            {/* Content */}
            <div className="min-h-[60px]">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-content-primary">
                  {step.node}
                </span>
                <span className="text-xs text-content-tertiary">
                  Step {index + 1}
                </span>
              </div>

              {step.timestamp && (
                <div className="text-xs text-content-tertiary mt-0.5">
                  {format(new Date(step.timestamp), 'HH:mm:ss.SSS')}
                </div>
              )}

              {step.current_field && (
                <div className="text-xs text-content-secondary mt-1">
                  Processing: <span className="font-medium text-cyan-400">{step.current_field}</span>
                </div>
              )}

              {step.newly_extracted && step.newly_extracted.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {step.newly_extracted.map((field, i) => (
                    <span
                      key={i}
                      className="px-1.5 py-0.5 bg-green-500/20 text-green-400 text-xs rounded border border-green-500/30"
                    >
                      +{field}
                    </span>
                  ))}
                </div>
              )}

              {step.missing_count > 0 && (
                <div className="text-xs text-orange-400 mt-1">
                  {step.missing_count} fields remaining
                </div>
              )}

              {step.next_node && (
                <div className="text-xs text-purple-400 mt-1">
                  → {step.next_node}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* End */}
      <div
        className={`relative pl-8 cursor-pointer transition-colors rounded ${
          selectedStepIndex === steps.length ? 'bg-accent-primary/10 -mx-4 px-4' : 'hover:bg-tertiary'
        }`}
        onClick={() => onStepClick?.(steps.length)}
      >
        <div className="absolute left-0 top-0 w-6 h-6 rounded-full bg-amber-500/30 border border-amber-500 flex items-center justify-center text-sm">
          🏁
        </div>
        <div className="text-sm font-medium text-content-primary">Response</div>
        <p className="text-xs text-content-tertiary line-clamp-2 mt-1">
          {trace.assistant_message}
        </p>
      </div>
    </div>
  );
}

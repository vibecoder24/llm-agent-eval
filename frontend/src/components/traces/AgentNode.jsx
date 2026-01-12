/**
 * Custom React Flow node for agent architecture view
 */
import { Handle, Position } from '@xyflow/react';

const nodeStyles = {
  Supervisor: {
    bg: 'bg-purple-900/40',
    bgInactive: 'bg-purple-900/10',
    border: 'border-purple-500',
    borderInactive: 'border-purple-500/30',
    accent: 'text-purple-400',
    accentInactive: 'text-purple-400/40',
    icon: '🎯',
    label: 'Supervisor'
  },
  Orchestrator: {
    bg: 'bg-purple-900/40',
    bgInactive: 'bg-purple-900/10',
    border: 'border-purple-500',
    borderInactive: 'border-purple-500/30',
    accent: 'text-purple-400',
    accentInactive: 'text-purple-400/40',
    icon: '🎯',
    label: 'Orchestrator'
  },
  QuestionAgent: {
    bg: 'bg-blue-900/40',
    bgInactive: 'bg-blue-900/10',
    border: 'border-blue-500',
    borderInactive: 'border-blue-500/30',
    accent: 'text-blue-400',
    accentInactive: 'text-blue-400/40',
    icon: '❓',
    label: 'Question Agent'
  },
  QuestionGenerator: {
    bg: 'bg-blue-900/40',
    bgInactive: 'bg-blue-900/10',
    border: 'border-blue-500',
    borderInactive: 'border-blue-500/30',
    accent: 'text-blue-400',
    accentInactive: 'text-blue-400/40',
    icon: '❓',
    label: 'Question Generator'
  },
  MultiFieldExtractor: {
    bg: 'bg-green-900/40',
    bgInactive: 'bg-green-900/10',
    border: 'border-green-500',
    borderInactive: 'border-green-500/30',
    accent: 'text-green-400',
    accentInactive: 'text-green-400/40',
    icon: '📋',
    label: 'Field Extractor'
  },
  Extractor: {
    bg: 'bg-green-900/40',
    bgInactive: 'bg-green-900/10',
    border: 'border-green-500',
    borderInactive: 'border-green-500/30',
    accent: 'text-green-400',
    accentInactive: 'text-green-400/40',
    icon: '📋',
    label: 'Extractor'
  },
  FieldPrioritizer: {
    bg: 'bg-cyan-900/40',
    bgInactive: 'bg-cyan-900/10',
    border: 'border-cyan-500',
    borderInactive: 'border-cyan-500/30',
    accent: 'text-cyan-400',
    accentInactive: 'text-cyan-400/40',
    icon: '🔢',
    label: 'Field Prioritizer'
  },
  ResponseGenerator: {
    bg: 'bg-amber-900/40',
    bgInactive: 'bg-amber-900/10',
    border: 'border-amber-500',
    borderInactive: 'border-amber-500/30',
    accent: 'text-amber-400',
    accentInactive: 'text-amber-400/40',
    icon: '💬',
    label: 'Response Generator'
  },
  Response: {
    bg: 'bg-amber-900/40',
    bgInactive: 'bg-amber-900/10',
    border: 'border-amber-500',
    borderInactive: 'border-amber-500/30',
    accent: 'text-amber-400',
    accentInactive: 'text-amber-400/40',
    icon: '💬',
    label: 'Response'
  },
  END: {
    bg: 'bg-amber-900/40',
    bgInactive: 'bg-amber-900/10',
    border: 'border-amber-500',
    borderInactive: 'border-amber-500/30',
    accent: 'text-amber-400',
    accentInactive: 'text-amber-400/40',
    icon: '🏁',
    label: 'Response'
  },
  START: {
    bg: 'bg-indigo-900/40',
    bgInactive: 'bg-indigo-900/10',
    border: 'border-indigo-500',
    borderInactive: 'border-indigo-500/30',
    accent: 'text-indigo-400',
    accentInactive: 'text-indigo-400/40',
    icon: '▶️',
    label: 'User Input'
  },
  default: {
    bg: 'bg-gray-800/60',
    bgInactive: 'bg-gray-800/20',
    border: 'border-gray-500',
    borderInactive: 'border-gray-500/30',
    accent: 'text-gray-400',
    accentInactive: 'text-gray-400/40',
    icon: '⚙️',
    label: 'Node'
  }
};

export default function AgentNode({ data, selected }) {
  const style = nodeStyles[data.nodeType] || nodeStyles.default;
  const isActive = data.isActive !== false; // Default to active if not specified
  const visitCount = data.visitCount || 0;

  const bgClass = isActive ? style.bg : style.bgInactive;
  const borderClass = isActive ? style.border : style.borderInactive;
  const accentClass = isActive ? style.accent : style.accentInactive;

  return (
    <div
      className={`px-4 py-3 rounded-xl border-2 min-w-[180px] max-w-[220px] ${bgClass} ${borderClass} ${
        selected ? 'ring-2 ring-accent-primary ring-offset-2 ring-offset-primary' : ''
      } ${isActive ? 'shadow-lg hover:shadow-xl' : 'opacity-50'} transition-all backdrop-blur-sm`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className={`w-3 h-3 ${isActive ? '!bg-gray-500 !border-gray-400' : '!bg-gray-700 !border-gray-600'} !border-2`}
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <span className={`text-lg ${isActive ? '' : 'opacity-50'}`}>{style.icon}</span>
          <span className={`font-semibold text-sm ${accentClass}`}>
            {data.label || style.label}
          </span>
        </div>
        {/* Visit count badge */}
        {isActive && visitCount > 0 && (
          <span className="px-1.5 py-0.5 bg-accent-primary/20 text-accent-primary text-[10px] rounded-full font-bold">
            ×{visitCount}
          </span>
        )}
      </div>

      {/* Role description */}
      {isActive && (
        <div className="text-[10px] text-content-tertiary mb-2">
          {data.nodeType === 'START' && 'Receives user input'}
          {data.nodeType === 'Orchestrator' && 'Routes to appropriate agents'}
          {data.nodeType === 'MultiFieldExtractor' && 'Extracts structured data'}
          {data.nodeType === 'FieldPrioritizer' && 'Determines field priority'}
          {data.nodeType === 'QuestionGenerator' && 'Creates clarifying questions'}
          {data.nodeType === 'ResponseGenerator' && 'Generates final response'}
          {data.nodeType === 'END' && 'Returns to user'}
        </div>
      )}

      {/* Extracted fields badges */}
      {data.newlyExtracted && data.newlyExtracted.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {data.newlyExtracted.slice(0, 3).map((field, i) => (
            <span
              key={i}
              className="px-1.5 py-0.5 bg-green-500/20 text-green-400 text-[10px] rounded border border-green-500/30"
            >
              +{field}
            </span>
          ))}
          {data.newlyExtracted.length > 3 && (
            <span className="px-1.5 py-0.5 bg-green-500/20 text-green-400 text-[10px] rounded border border-green-500/30">
              +{data.newlyExtracted.length - 3} more
            </span>
          )}
        </div>
      )}

      {/* Message preview for start/end nodes */}
      {(data.nodeType === 'START' || data.nodeType === 'END') && data.message && (
        <div className="text-[10px] text-content-tertiary mt-2 line-clamp-2 italic border-t border-divide-subtle pt-2">
          "{data.message.substring(0, 50)}{data.message.length > 50 ? '...' : ''}"
        </div>
      )}

      {/* Inactive indicator */}
      {!isActive && (
        <div className="text-[10px] text-content-tertiary italic mt-1">
          Not used in this execution
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className={`w-3 h-3 ${isActive ? '!bg-gray-500 !border-gray-400' : '!bg-gray-700 !border-gray-600'} !border-2`}
      />
    </div>
  );
}

// Node type registration for React Flow
export const nodeTypes = {
  agentNode: AgentNode,
};

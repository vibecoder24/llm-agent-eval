/**
 * Modal component with dark theme
 */
export default function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
      ></div>

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className={`relative bg-secondary rounded-lg border border-divide shadow-2xl ${sizeClasses[size]} w-full`}>
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-divide-subtle">
            <h3 className="text-xl font-semibold text-content-primary">{title}</h3>
            <button
              onClick={onClose}
              className="text-content-tertiary hover:text-content-primary transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

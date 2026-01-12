/**
 * Reusable Card component with dark theme
 */
export default function Card({ children, title, className = '', headerAction, noPadding = false }) {
  // Check if className contains !p-0 to determine if padding should be removed
  const shouldRemovePadding = noPadding || className.includes('!p-0');

  return (
    <div className={`bg-secondary rounded-lg border border-divide-subtle flex flex-col ${className}`}>
      {title && (
        <div className="px-6 py-4 border-b border-divide-subtle flex justify-between items-center shrink-0">
          <h3 className="text-lg font-semibold text-content-primary">{title}</h3>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      <div className={`${shouldRemovePadding ? '' : 'p-6'} flex-1 min-h-0`}>
        {children}
      </div>
    </div>
  );
}

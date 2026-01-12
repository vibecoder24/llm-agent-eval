/**
 * Reusable Badge component with dark theme
 */
export default function Badge({ children, variant = 'default', size = 'md', className = '' }) {
  const baseClasses = 'inline-flex items-center font-medium rounded-full';

  const variantClasses = {
    default: 'bg-content-secondary/15 text-content-secondary',
    success: 'bg-accent-green/15 text-accent-green',
    error: 'bg-accent-red/15 text-accent-red',
    warning: 'bg-accent-yellow/15 text-accent-yellow',
    info: 'bg-accent-primary/20 text-accent-primary',
  };

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  };

  return (
    <span className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}>
      {children}
    </span>
  );
}

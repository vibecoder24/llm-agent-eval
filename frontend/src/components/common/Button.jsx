/**
 * Reusable Button component with dark theme
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  disabled = false,
  type = 'button',
  className = ''
}) {
  const baseClasses = 'font-medium rounded-md transition-all duration-fast focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';

  const variantClasses = {
    primary: 'bg-tertiary text-content-primary border border-divide hover:bg-surface hover:border-accent-primary',
    secondary: 'bg-secondary text-content-secondary border border-divide-subtle hover:bg-tertiary hover:text-content-primary',
    danger: 'bg-accent-red/20 text-accent-red border border-accent-red hover:bg-accent-red/30',
    success: 'bg-accent-green/20 text-accent-green border border-accent-green hover:bg-accent-green/30',
    outline: 'bg-transparent text-content-secondary border border-divide hover:bg-tertiary hover:text-content-primary',
  };

  const sizeClasses = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </button>
  );
}

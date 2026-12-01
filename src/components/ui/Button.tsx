import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'success';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#2563EB] text-white border border-[#2563EB] hover:bg-[#1D4ED8] hover:border-[#1D4ED8] active:bg-[#1E40AF] shadow-[var(--shadow-card)] disabled:opacity-50',
  secondary:
    'bg-white text-[#101632] border border-[#E6EBF3] hover:bg-[#F5F7FC] hover:border-[#CBD5E1] active:bg-[#E8EEFC] shadow-[var(--shadow-card)] disabled:opacity-50',
  outline:
    'bg-transparent text-[#101632] border border-[#CBD5E1] hover:bg-[#F5F7FC] active:bg-[#E8EEFC] disabled:opacity-50',
  ghost:
    'bg-transparent text-[#52617D] border border-transparent hover:bg-[#F5F7FC] hover:text-[#101632] active:bg-[#E8EEFC] disabled:opacity-50',
  destructive:
    'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FECACA] active:bg-[#FCA5A5] disabled:opacity-50',
  success:
    'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] hover:bg-[#BBF7D0] disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8.5 px-3 text-xs font-medium rounded-[10px] gap-1.5',
  md: 'h-10 px-4 text-[13px] font-medium rounded-[10px] gap-2',
  lg: 'h-11 px-4.5 text-sm font-medium rounded-xl gap-2',
  icon: 'h-9.5 w-9.5 p-0 rounded-[10px] justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      className = '',
      type = 'button',
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {loading && (
          <span
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

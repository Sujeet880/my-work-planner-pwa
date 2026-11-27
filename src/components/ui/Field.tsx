import React from 'react';

interface FieldWrapperProps {
  id: string;
  label: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  children: React.ReactNode;
}

export function FieldWrapper({
  id,
  label,
  required,
  helperText,
  error,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-[#0F172A]"
      >
        {label}
        {required && (
          <span className="ml-1 text-[#B91C1C]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-help`} className="text-xs text-[#64748B]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

const baseInputClasses =
  'w-full rounded-lg border bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors duration-150 hover:border-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-[#F1F5F9] disabled:text-[#64748B] disabled:cursor-not-allowed';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ hasError, className = '', ...props }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={hasError || undefined}
        className={`h-10 ${baseInputClasses} ${
          hasError ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]' : 'border-[#CBD5E1]'
        } ${className}`}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function Textarea({ hasError, className = '', ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={`min-h-[84px] py-2 ${baseInputClasses} ${
        hasError ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]' : 'border-[#CBD5E1]'
      } ${className}`}
      {...props}
    />
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function Select({ hasError, className = '', children, ...props }: SelectProps) {
  return (
    <select
      aria-invalid={hasError || undefined}
      className={`h-10 pr-8 ${baseInputClasses} ${
        hasError ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]' : 'border-[#CBD5E1]'
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

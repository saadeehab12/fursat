import React from 'react';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'text';
  icon?: React.ReactNode;
};

export function Button({
  variant = 'primary',
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === 'primary'
      ? 'btn btn-primary'
      : variant === 'secondary'
        ? 'btn btn-secondary'
        : 'btn-text';

  return (
    <button
      type={type}
      className={`${variantClass} ${className}`.trim()}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

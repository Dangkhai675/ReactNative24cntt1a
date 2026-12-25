import React from 'react';

const Button = ({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  loading = false,
  disabled = false,
  ...props
}) => {
  const isDisabled = loading || disabled;

  return (
    <button
      type={type}
      className={`ui-button ui-button--${variant} ui-button--${size} ${className}`.trim()}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="spinner ui-button__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
};

export default Button;

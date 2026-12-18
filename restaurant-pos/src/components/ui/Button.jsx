import React from 'react';

const Button = ({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) => (
  <button
    type={type}
    className={`ui-button ui-button--${variant} ui-button--${size} ${className}`.trim()}
    {...props}
  >
    {children}
  </button>
);

export default Button;

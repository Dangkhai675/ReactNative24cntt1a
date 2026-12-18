import React from 'react';

const Badge = ({ variant = 'neutral', className = '', children, ...props }) => (
  <span className={`ui-badge ui-badge--${variant} ${className}`.trim()} {...props}>
    {children}
  </span>
);

export default Badge;

import React from 'react';

const IconButton = ({ label, className = '', children, ...props }) => (
  <button
    type="button"
    className={`ui-icon-button ${className}`.trim()}
    aria-label={label}
    title={label}
    {...props}
  >
    {children}
  </button>
);

export default IconButton;

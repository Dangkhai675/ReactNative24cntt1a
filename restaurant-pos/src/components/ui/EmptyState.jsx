import React from 'react';

const EmptyState = ({ icon, title, description, action, className = '' }) => (
  <div className={`ui-empty-state ${className}`.trim()}>
    {icon && <div className="ui-empty-state__icon">{icon}</div>}
    <div className="ui-empty-state__title">{title}</div>
    {description && <p className="ui-empty-state__description">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;

import React from 'react';

const StatCard = ({ label, value, description, icon, badge, className = '' }) => (
  <div className={`ui-stat-card ${className}`.trim()}>
    {badge && <span className="absolute right-3 top-3">{badge}</span>}
    {icon && <div className="mb-2 inline-flex rounded-xl bg-[var(--brand-soft)] p-2 text-[var(--brand)]">{icon}</div>}
    <div className="ui-stat-card__label">{label}</div>
    <div className="ui-stat-card__value">{value}</div>
    {description && <div className="ui-stat-card__description">{description}</div>}
  </div>
);

export default StatCard;

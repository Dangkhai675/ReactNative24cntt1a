import React from 'react';

const Tabs = ({ items, value, onChange, label, className = '' }) => (
  <div className={`ui-tabs ${className}`.trim()} role="tablist" aria-label={label}>
    {items.map(item => (
      <button
        key={item.value}
        type="button"
        role="tab"
        aria-selected={value === item.value}
        className="ui-tabs__tab"
        onClick={() => onChange(item.value)}
      >
        {item.icon}
        {item.label}
        {item.count !== undefined && <span>{item.count}</span>}
      </button>
    ))}
  </div>
);

export default Tabs;

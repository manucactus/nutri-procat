import React from 'react';
import { CalendarDays, LayoutDashboard, Scale, Settings, ShieldCheck } from 'lucide-react';

export default function BottomNav({ activeTab, onChange, isAdmin, pendingResetRequests }) {
  const tabs = [
    { id: 'dashboard', label: 'Hoy', icon: LayoutDashboard },
    { id: 'calendar', label: 'Calendario', icon: CalendarDays },
    { id: 'equivalences', label: 'Equivalencias', icon: Scale },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ];

  if (isAdmin) {
    tabs.push({
      id: 'admin',
      label: 'Admin',
      icon: ShieldCheck,
      badge: pendingResetRequests > 0 ? pendingResetRequests : null,
    });
  }

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <div className="bottom-nav-inner">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onChange(t.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="nav-icon-pill">
                <Icon size={20} />
              </span>
              <span>{t.label}</span>
              {t.badge ? <span className="nav-badge">{t.badge}</span> : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

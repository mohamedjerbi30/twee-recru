'use client';

import React from 'react';
import { Search, Filter } from 'lucide-react';
import { Card } from '@/components/UI';

// --- ModuleHeader ---
interface ModuleHeaderProps {
  title: string;
  description?: string;
  icon: React.ReactNode;
  actions?: React.ReactNode;
  stats?: React.ReactNode;
  className?: string;
}

export function ModuleHeader({
  title,
  description,
  icon,
  actions,
  stats,
  className = ''
}: ModuleHeaderProps) {
  return (
    <div className={`bg-linear-to-r from-primary to-secondary text-white shadow-lg overflow-hidden ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-inner">
              {React.cloneElement(
  icon as React.ReactElement<{ className?: string }>,
  { className: 'w-10 h-10 md:w-12 md:h-12 text-white' }
) }
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-1">{title}</h1>
              {description && <p className="text-white/70 text-lg font-medium">{description}</p>}
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap gap-3 w-full md:w-auto">
              {actions}
            </div>
          )}
        </div>
        
        {stats && (
          <div className="mt-10">
            {stats}
          </div>
        )}
      </div>
    </div>
  );
}

// --- ModuleStats ---
interface StatItem {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: 'up' | 'down';
  trendValue?: string;
}

interface ModuleStatsProps {
  stats: StatItem[];
  loading?: boolean;
  gridCols?: string;
}

export function ModuleStats({
  stats,
  loading = false,
  gridCols = 'grid-cols-2 md:grid-cols-4'
}: ModuleStatsProps) {
  return (
    <div className={`grid gap-4 ${gridCols}`}>
      {stats.map((s, i) => (
        <div key={i} className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/10 hover:bg-white/15 transition-all">
          <div className="flex items-center justify-between mb-1">
            <p className="text-white/70 text-xs font-semibold uppercase tracking-wider">{s.label}</p>
            {s.icon && React.cloneElement(s.icon as React.ReactElement<{ className?: string }>, { className: 'w-5 h-5 text-white/30' })}
          </div>
          <div className="flex items-end justify-between">
            <p className="text-2xl md:text-3xl font-bold">{loading ? '...' : s.value}</p>
            {s.trend && s.trendValue && (
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.trend === 'up' ? 'bg-green-400/20 text-green-300' : 'bg-red-400/20 text-red-300'}`}>
                {s.trend === 'up' ? '↑' : '↓'} {s.trendValue}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// --- ModuleFilters ---
interface FilterOption {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}

interface ModuleFiltersProps {
  searchPlaceholder?: string;
  search: string;
  onSearchChange: (value: string) => void;
  filters?: FilterOption[];
  rightContent?: React.ReactNode;
}

export function ModuleFilters({
  searchPlaceholder = "Rechercher...",
  search,
  onSearchChange,
  filters = [],
  rightContent
}: ModuleFiltersProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6 sticky top-0 z-10 flex flex-col md:flex-row gap-4 items-center">
      <div className="relative flex-1 w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium"
        />
      </div>
      
      {filters.map((f, i) => (
        <div key={i} className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            className="w-full md:w-auto px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-50 transition-all shadow-xs"
          >
            <option value="">{f.label}</option>
            {f.options.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      ))}
      
      {rightContent && (
        <div className="ml-auto">
          {rightContent}
        </div>
      )}
    </div>
  );
}

// --- ModuleTabs ---
interface ModuleTabsProps {
  tabs: { id: string; label: string; count?: number }[];
  activeTab: string;
  onTabChange: (id: string) => void;
}

export function ModuleTabs({
  tabs,
  activeTab,
  onTabChange
}: ModuleTabsProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-1 mb-6 flex gap-1 inline-flex max-w-full overflow-x-auto scrollbar-hide">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === tab.id
              ? 'bg-primary text-white shadow-md'
              : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
            }`}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

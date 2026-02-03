/**
 * Sidebar Configuration and State Persistence
 */

const STORAGE_KEY = 'skrebe-sidebar-collapsed';

/**
 * Get the sidebar collapsed state from localStorage
 * Defaults to false (expanded) for first-time users
 */
export function getSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

/**
 * Set the sidebar collapsed state in localStorage
 */
export function setSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, String(collapsed));
}

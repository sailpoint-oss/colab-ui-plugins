/**
 * Inline SVG path data for the icon set (stroke-based, 24×24 viewBox).
 * Kept as raw path markup so components can drop them into an [innerHTML]-free
 * <svg> via the IconComponent. Geometric / line style — playful but legible.
 */
export const ICON_PATHS: Record<string, string> = {
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 19.5a6.5 6.5 0 0 1 13 0"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6"/><path d="M17 13.4a5.5 5.5 0 0 1 3.5 5.1"/>',
  briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2.2"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5"/><path d="M3 12.5h18"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  server: '<rect x="3.5" y="4.5" width="17" height="6" rx="1.8"/><rect x="3.5" y="13.5" width="17" height="6" rx="1.8"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.5-3 7.4-7 8.9-4-1.5-7-4.4-7-8.9V6z"/><path d="m9 12 2 2 4-4"/>',
  database: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6"/><path d="M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>',
  boxes: '<path d="M12 3.5 5 7v7l7 3.5 7-3.5V7z"/><path d="m5 7 7 3.5L19 7M12 10.5V18"/>',
  key: '<circle cx="8" cy="12" r="3.5"/><path d="M11.2 11h9M17 11v3.5M20 11v3"/>',
  code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
  cloud: '<path d="M7.5 18a4 4 0 0 1-.4-8A5.2 5.2 0 0 1 17 9.8a3.6 3.6 0 0 1-.6 8.2z"/>',
  chat: '<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3.5V15.5H6.5a2 2 0 0 1-2-2z"/>',
  lifebuoy: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="m7.5 7.5 2 2M14.5 14.5l2 2M16.5 7.5l-2 2M9.5 14.5l-2 2"/>',
  building: '<rect x="5" y="3.5" width="14" height="17" rx="1.6"/><path d="M9 7.5h.01M15 7.5h.01M9 11h.01M15 11h.01M9 14.5h.01M15 14.5h.01M10.5 20.5v-3h3v3"/>',
  arrowLeft: '<path d="M14 6l-6 6 6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  cart: '<path d="M4 5h2l1.6 9.2a1.5 1.5 0 0 0 1.5 1.3h7.2a1.5 1.5 0 0 0 1.5-1.2L20 8H7"/><circle cx="10" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  sparkle: '<path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8 3.5v4M16 3.5v4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.2l2.8 1.8"/>',
};

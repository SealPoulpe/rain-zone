// Popups: small blocky "+N" labels shown where a block was scored. They float up and fade via CSS.

// How long a popup stays on screen. Keep in sync with the points-popup animation in App.css.
export const POPUP_DURATION_MS = 1000;

// xPercent is the popup's horizontal center; yPercent is where its bottom edge starts.
export const createPopup = (id, xPercent, yPercent, value, color, nowMs) => ({
  id,
  xPercent,
  yPercent,
  value,
  color,
  expiresAt: nowMs + POPUP_DURATION_MS,
});

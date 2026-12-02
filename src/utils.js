// Small shared helpers used across the game.

// Multipliers produce fractional values (and float noise like 2.2000000000000006), so round for display.
export const formatValue = (value) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 2 });

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const randomBetween = (min, max) => min + Math.random() * (max - min);

// -1 or 1 with equal odds, for picking a random starting direction.
export const randomDirection = () => (Math.random() < 0.5 ? -1 : 1);

// "#rrggbb" -> [r, g, b]
export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Moves each channel of `from` toward `to` by `amount` (0 = unchanged, 1 = fully `to`).
export const mixRgb = (from, to, amount) => from.map((c, i) => Math.round(c + (to[i] - c) * amount));

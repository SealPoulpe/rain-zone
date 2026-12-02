// Fireworks: each "Firework Chance" bought adds to a chance, rolled once per second, of launching a
// firework shell (a small circle, internally a "seed") that travels slowly in an arc across the screen.
// Blocks that touch it feed it their value; once fed enough it bursts into a large circular multiplier
// zone (a "bloom") that lasts a limited time and shrinks each time it boosts a block.
// Shells that finish their arc unfed are lost.
import { clamp, randomBetween } from "../utils";
import { PLANT_SIZE_PERCENT } from "./plant";

export const FIREWORK_ROLL_INTERVAL_TICKS = 100; // 100 ticks x 10ms = roll once per second

// Arc shape, randomized per launch (percent of the RainZone; flight time in ticks of 10ms)
const FIREWORK_EDGE_MIN = 5;                // Launch distance from the side wall it starts near
const FIREWORK_EDGE_MAX = 20;
const FIREWORK_MIN_SPAN = 50;               // Horizontal distance from launch to landing
const FIREWORK_MAX_SPAN = 90;
const FIREWORK_MIN_HEIGHT = 45;             // How far above the launch point the arc peaks
const FIREWORK_MAX_HEIGHT = 75;
const FIREWORK_MIN_FLIGHT_TICKS = 1000;     // 10-14 seconds from launch to landing
const FIREWORK_MAX_FLIGHT_TICKS = 1400;

export const SEED_RADIUS_PERCENT = 2;       // 20px diameter in the 500px RainZone
export const SEED_BLOOM_THRESHOLD = 10;     // Total block value needed to burst
export const SEED_COLOR = "#81c784";

const BLOOM_RADIUS_PERCENT = 12;            // 120px diameter in the 500px RainZone
export const BLOOM_MULTIPLIER = 5;          // Before Firework Multiplier research
const BLOOM_GROW_MS = 500;                  // Time to burst out from seed size to full size (eased out)
const BLOOM_DURATION_MS = 30000;            // Time spent at full size, after growing
const BLOOM_COLOR = "#f06292";
const BLOOM_SHRINK_PER_HIT = 0.1;           // Each block boosted shrinks the bloom by 10% of its full size
const BLOOM_MAX_HITS = 8;                   // On this hit the bloom vanishes
const BLOOM_SHRINK_EASE = 0.2;              // Share of the remaining shrink applied per tick (~0.1s to settle)
const BLOOM_VANISH_MS = 300;                // How long the final shrink-and-fade takes before removal
const BLOOM_HIT_FLASH_MS = 150;             // How long the outline flashes bright after a hit
const BLOOM_OPACITY = 0.6;                  // Normal outline opacity (matches the .bloom CSS)

// --- Shells ---

// Launches a firework shell on a parabolic arc: it starts just above the plants near one side, rises to a
// peak and comes back down on the other side. The arc's span, peak height and flight time are randomized,
// and the launch velocity and gravity are solved from them so the whole arc stays inside the RainZone:
//   vy = 4 * height / time,  gravity = 2 * vy / time,  vx = span / time
export const createFirework = (id) => {
  const launchY = 100 - PLANT_SIZE_PERCENT - SEED_RADIUS_PERCENT;
  const goingRight = Math.random() < 0.5;
  const startX = randomBetween(FIREWORK_EDGE_MIN, FIREWORK_EDGE_MAX);
  const span = randomBetween(FIREWORK_MIN_SPAN, Math.min(FIREWORK_MAX_SPAN, 100 - 2 * startX));
  const height = randomBetween(FIREWORK_MIN_HEIGHT, FIREWORK_MAX_HEIGHT);
  const flightTicks = randomBetween(FIREWORK_MIN_FLIGHT_TICKS, FIREWORK_MAX_FLIGHT_TICKS);
  const launchSpeedY = (4 * height) / flightTicks;
  return {
    id: `seed-${id}`,
    xPercent: goingRight ? startX : 100 - startX,
    yPercent: launchY,
    launchY,
    velocityX: ((goingRight ? 1 : -1) * span) / flightTicks,
    velocityY: -launchSpeedY,
    gravity: (2 * launchSpeedY) / flightTicks,
    progress: 0,
  };
};

// Moves a firework shell one tick along its arc.
export const moveFirework = (seed) => ({
  ...seed,
  xPercent: seed.xPercent + seed.velocityX,
  yPercent: seed.yPercent + seed.velocityY,
  velocityY: seed.velocityY + seed.gravity,
});

// True once a firework shell's arc is over (it has come back down to its launch height),
// or it has somehow left the RainZone.
export const fireworkIsOffscreen = (seed) =>
  (seed.velocityY > 0 && seed.yPercent > seed.launchY) ||
  seed.yPercent < -SEED_RADIUS_PERCENT ||
  seed.xPercent < -SEED_RADIUS_PERCENT ||
  seed.xPercent > 100 + SEED_RADIUS_PERCENT;

// --- Blooms (bursts) ---

// A bloom is a circular multiplier zone where its firework burst. The center is nudged inward if needed
// so the full-size circle stays inside the RainZone. It grows from seed size to full size over
// BLOOM_GROW_MS, then lasts BLOOM_DURATION_MS at full size.
export const createBloom = (seed, nowMs, multiplier) => ({
  id: `bloom-${seed.id}`,
  shape: "circle",
  xPercent: clamp(seed.xPercent, BLOOM_RADIUS_PERCENT, 100 - BLOOM_RADIUS_PERCENT),
  yPercent: clamp(seed.yPercent, BLOOM_RADIUS_PERCENT, 100 - BLOOM_RADIUS_PERCENT),
  multiplier, // BLOOM_MULTIPLIER plus any Firework Multiplier research
  color: BLOOM_COLOR,
  startedAt: nowMs,
  expiresAt: nowMs + BLOOM_GROW_MS + BLOOM_DURATION_MS,
  hits: 0,             // Blocks this bloom has boosted; each one shrinks it
  scale: 1,            // Displayed size multiplier, eased toward targetScale for a smooth shrink
  targetScale: 1,      // 1 - hits x BLOOM_SHRINK_PER_HIT, or 0 once vanishing
  lastHitAt: null,     // For the brief flash on each hit
  vanishingAt: null,   // Set on the final hit; the bloom shrinks away and is removed after BLOOM_VANISH_MS
});

// Current radius of a bloom from growth alone: bursts from seed radius to full radius over BLOOM_GROW_MS,
// fast at first and settling at the end (cubic ease-out).
export const bloomRadius = (bloom, nowMs) => {
  const t = Math.min(Math.max((nowMs - bloom.startedAt) / BLOOM_GROW_MS, 0), 1);
  const growth = 1 - (1 - t) ** 3;
  return SEED_RADIUS_PERCENT + (BLOOM_RADIUS_PERCENT - SEED_RADIUS_PERCENT) * growth;
};

// Advances a bloom's shrink animation by one tick (ease displayed scale toward the target).
export const easeBloomScale = (bloom) => {
  bloom.scale += (bloom.targetScale - bloom.scale) * BLOOM_SHRINK_EASE;
};

// Registers a block boost against a bloom: shrink it, flash it, and start vanishing on the final hit.
export const hitBloom = (bloom, nowMs) => {
  bloom.hits += 1;
  bloom.lastHitAt = nowMs;
  if (bloom.hits >= BLOOM_MAX_HITS) {
    bloom.vanishingAt = nowMs;
    bloom.targetScale = 0;
  } else {
    bloom.targetScale = 1 - bloom.hits * BLOOM_SHRINK_PER_HIT;
  }
};

// True once a bloom should be removed: its time ran out, or its vanish animation has finished.
export const bloomIsFinished = (bloom, nowMs) =>
  bloom.expiresAt <= nowMs || (bloom.vanishingAt !== null && nowMs - bloom.vanishingAt >= BLOOM_VANISH_MS);

// Whole seconds left at full size. Holds at the full duration while the bloom is still growing.
export const bloomSecondsLeft = (bloom, nowMs) => {
  const msLeft = Math.min(bloom.expiresAt - nowMs, BLOOM_DURATION_MS);
  return Math.max(0, Math.ceil(msLeft / 1000));
};

// Outline opacity: fades out while vanishing; otherwise flashes to full briefly after each hit.
export const bloomOpacity = (bloom, nowMs) => {
  if (bloom.vanishingAt !== null) {
    return BLOOM_OPACITY * Math.max(0, 1 - (nowMs - bloom.vanishingAt) / BLOOM_VANISH_MS);
  }
  if (bloom.lastHitAt !== null && nowMs - bloom.lastHitAt < BLOOM_HIT_FLASH_MS) {
    return 1;
  }
  return BLOOM_OPACITY;
};

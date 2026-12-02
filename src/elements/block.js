// Blocks: the falling squares ("raindrops"). They fall under gravity, bounce off bouncers, pick up value
// from multiplier zones, and are scored when they land in a plant or hit the ground.
import { hexToRgb, mixRgb } from "../utils";
import { BOUNCER_WIDTH_PERCENT, BOUNCER_Y_PERCENT } from "./bouncer";

// Value of a new block before research upgrades and multipliers
export const BLOCK_VALUE = 1;

// Downward acceleration added to every block's vertical velocity each tick (percent of the RainZone per tick²)
export const GRAVITY = 0.001;

// Block size as a percentage of the RainZone (5px block / 500px zone). Keep in sync with App.css.
export const BLOCK_SIZE_PERCENT = 1;

// Each multiplier zone a block passes through blends this much of the zone's color into the block.
const BLOCK_TINT_STRENGTH = 0.25;
const BLOCK_BASE_TINT = [255, 255, 255];

// Aura: a translucent glow whose size grows with the block's total multiplier (logarithmically,
// so a single x1.1 gives a faint hint and big stacks don't swamp the screen).
const AURA_BASE_PX = 1;
const AURA_PX_PER_LN_MULTIPLIER = 3;
const AURA_MAX_PX = 12;
const AURA_ALPHA = 0.35;

// A new block at the given position, worth baseValue (BLOCK_VALUE plus any Block Base Value research).
export const createBlock = (key, xPercent, yPercent, baseValue) => ({
  key,
  xPercent,
  yPercent,
  momentum: 0.1 + Math.random() * 0.2,
  value: baseValue,
  baseValue,        // Value before any multipliers (for the aura size)
  boostedBy: [],    // Ids of multiplier zones that have already applied to this block
  seedsHit: [],     // Ids of firework shells this block has already fed
  color: undefined, // Color of the last multiplier zone passed through (none yet)
  tint: BLOCK_BASE_TINT, // Rendered color: white, nudged toward each zone's color as it's boosted
});

// Moves a block one tick: gravity accelerates it downward (momentum is vertical velocity, positive = down).
// Position is capped at 100% (the despawn line); blocks bounced up hit the ceiling and stop rising.
export const moveBlock = (block, bouncers) => {
  let momentum = block.momentum + GRAVITY;
  let yPercent = Math.min(block.yPercent + momentum, 100);
  if (yPercent < 0) {
    yPercent = 0;
    momentum = 0;
  }

  // Bounce off any bouncer the block's bottom edge crossed this tick while falling.
  // Swept check (previous vs. new bottom edge) so fast blocks can't pass through a thin bouncer.
  if (momentum > 0) {
    const previousBottom = block.yPercent + BLOCK_SIZE_PERCENT;
    const newBottom = yPercent + BLOCK_SIZE_PERCENT;
    const hitBouncer = bouncers.find(
      (bouncer) =>
        previousBottom <= BOUNCER_Y_PERCENT &&
        newBottom >= BOUNCER_Y_PERCENT &&
        block.xPercent + BLOCK_SIZE_PERCENT > bouncer.xPercent &&
        block.xPercent < bouncer.xPercent + BOUNCER_WIDTH_PERCENT
    );
    if (hitBouncer) {
      yPercent = BOUNCER_Y_PERCENT - BLOCK_SIZE_PERCENT; // Rest on top of the bouncer
      momentum = -momentum;
    }
  }

  return { ...block, yPercent, momentum };
};

// Applies a multiplier zone's boost to a block (mutates it): multiplies its value, records the zone so it
// can't boost this block again, and tints the block toward the zone's color.
export const boostBlock = (block, zone) => {
  block.value *= zone.multiplier;
  block.boostedBy = [...block.boostedBy, zone.id];
  block.color = zone.color; // Last zone's color: used for the aura and "+N" popups
  block.tint = mixRgb(block.tint, hexToRgb(zone.color), BLOCK_TINT_STRENGTH);
};

// CSS box-shadow for a boosted block's aura, or undefined if it hasn't been boosted.
export const blockAuraShadow = (block) => {
  const multiplier = block.value / block.baseValue;
  if (multiplier <= 1 || !block.color) return undefined;
  const auraPx = Math.min(AURA_BASE_PX + Math.log(multiplier) * AURA_PX_PER_LN_MULTIPLIER, AURA_MAX_PX);
  const [r, g, b] = hexToRgb(block.color);
  return `0 0 ${auraPx * 2}px ${auraPx}px rgba(${r}, ${g}, ${b}, ${AURA_ALPHA})`;
};

// True if the block's square overlaps a rectangle (zone, plant, ...).
export const blockOverlapsZone = (block, zone) =>
  block.xPercent < zone.xPercent + zone.widthPercent &&
  block.xPercent + BLOCK_SIZE_PERCENT > zone.xPercent &&
  block.yPercent < zone.yPercent + zone.heightPercent &&
  block.yPercent + BLOCK_SIZE_PERCENT > zone.yPercent;

// True if the block's square overlaps a circle (center and radius in percent of the RainZone).
// The RainZone is square, so percent distances are the same on both axes.
export const blockOverlapsCircle = (block, centerX, centerY, radius) => {
  const closestX = Math.min(Math.max(centerX, block.xPercent), block.xPercent + BLOCK_SIZE_PERCENT);
  const closestY = Math.min(Math.max(centerY, block.yPercent), block.yPercent + BLOCK_SIZE_PERCENT);
  const dx = centerX - closestX;
  const dy = centerY - closestY;
  return dx * dx + dy * dy <= radius * radius;
};

// Collision check for any multiplier area: rectangular zones or circular blooms.
export const blockOverlapsArea = (block, area) =>
  area.shape === "circle"
    ? blockOverlapsCircle(block, area.xPercent, area.yPercent, area.radiusPercent)
    : blockOverlapsZone(block, area);

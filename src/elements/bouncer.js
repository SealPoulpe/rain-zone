// Bouncers: horizontal panels that sweep side to side near the bottom of the RainZone.
// A falling block that lands on one has its vertical velocity inverted (see moveBlock in block.js).
import { randomDirection } from "../utils";

export const BOUNCER_WIDTH_PERCENT = 15;   // 75px of the 500px RainZone
export const BOUNCER_HEIGHT_PERCENT = 1;   // 5px of the 500px RainZone
export const BOUNCER_Y_PERCENT = 88;       // Top edge of the bouncer, just above the despawn line
export const BOUNCER_SPEED = 0.2;          // Percent of the RainZone per tick
export const BOUNCER_COLOR = "#ba68c8";

export const createBouncer = (id) => ({
  id,
  xPercent: Math.random() * (100 - BOUNCER_WIDTH_PERCENT),
  velocityX: BOUNCER_SPEED * randomDirection(),
});

// Moves a bouncer one tick horizontally, bouncing off the side walls.
export const moveBouncer = (bouncer) => {
  const maxX = 100 - BOUNCER_WIDTH_PERCENT;
  let xPercent = bouncer.xPercent + bouncer.velocityX;
  let velocityX = bouncer.velocityX;
  if (xPercent <= 0 || xPercent >= maxX) {
    xPercent = Math.min(Math.max(xPercent, 0), maxX);
    velocityX = -velocityX;
  }
  return { ...bouncer, xPercent, velocityX };
};

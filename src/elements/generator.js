// Automatic block generators: downward-pointing triangles that sweep back and forth along the top,
// dropping a block from their tip at a fixed interval (sped up by Generator Speed research).
import { randomDirection } from "../utils";
import { BLOCK_SIZE_PERCENT } from "./block";

export const GENERATOR_WIDTH_PERCENT = 4;          // 20px of the 500px RainZone. Keep in sync with App.css.
export const GENERATOR_HEIGHT_PERCENT = 2.4;       // 12px of the 500px RainZone. Keep in sync with App.css.
export const GENERATOR_SPEED = 0.15;               // Percent of the RainZone per tick
export const GENERATOR_SPAWN_INTERVAL_TICKS = 100; // 100 ticks x 10ms = one block per second

export const createGenerator = (id) => ({
  id,
  xPercent: Math.random() * (100 - GENERATOR_WIDTH_PERCENT),
  velocityX: GENERATOR_SPEED * randomDirection(),
  // Random starting cooldown so multiple generators don't all fire in lockstep
  ticksUntilSpawn: Math.floor(Math.random() * GENERATOR_SPAWN_INTERVAL_TICKS),
});

// Moves a generator one tick horizontally, bouncing off the side walls.
export const moveGenerator = (generator) => {
  const maxX = 100 - GENERATOR_WIDTH_PERCENT;
  let xPercent = generator.xPercent + generator.velocityX;
  let velocityX = generator.velocityX;
  if (xPercent <= 0 || xPercent >= maxX) {
    xPercent = Math.min(Math.max(xPercent, 0), maxX);
    velocityX = -velocityX;
  }
  return { ...generator, xPercent, velocityX };
};

// X position for a block so it drops centered under the generator's tip.
export const generatorSpawnX = (generator) =>
  generator.xPercent + GENERATOR_WIDTH_PERCENT / 2 - BLOCK_SIZE_PERCENT / 2;

// Plants: square plots along the bottom of the RainZone. Blocks (raindrops) that touch a plant are
// absorbed and their value is stored in it, up to a cap. Holding down on a plant (or a harvester)
// drains its store into the player's total.
//
// Also defines the ground: blocks that miss every plant and hit the floor score a reduced amount.

export const PLANT_COUNT = 5;
export const PLANT_SIZE_PERCENT = 10;  // 50px square in the 500px RainZone; sits below the bouncers (88%)
export const PLANT_CAPACITY = 50;      // Most a plant can store; extra value from blocks landing in a full plant is lost
export const PLANT_COLOR = "#66bb6a";
const PLANT_DRAIN_FRACTION = 0.02;     // Share of the store drained per tick while held
const PLANT_DRAIN_MIN = 0.1;           // Minimum drained per tick (10 points/sec) so small stores finish quickly

// Blocks that miss every plant and hit the ground score only ln(value), never less than GROUND_MIN_VALUE.
// e.g. 1 -> 0.25, 1.1 -> 0.25, 5 -> ~1.61, 27.5 -> ~3.31. (Math.log is the natural log.)
const GROUND_MIN_VALUE = 0.25;
export const groundValueFor = (value) => Math.max(Math.log(value), GROUND_MIN_VALUE);
export const GROUND_RESEARCH_FACTOR = 0.1;    // Ground hits also give this fraction of their (reduced) score as research
export const GROUND_POPUP_COLOR = "#808080";  // Gray "+N" for ground hits, to show they're worth less

// Evenly spaces the plants along the bottom edge with equal gaps between them and at the walls.
export const createPlants = () => {
  const gap = (100 - PLANT_COUNT * PLANT_SIZE_PERCENT) / (PLANT_COUNT + 1);
  return Array.from({ length: PLANT_COUNT }, (_, i) => ({
    id: i,
    xPercent: gap + i * (PLANT_SIZE_PERCENT + gap),
    yPercent: 100 - PLANT_SIZE_PERCENT,
    widthPercent: PLANT_SIZE_PERCENT,
    heightPercent: PLANT_SIZE_PERCENT,
    stored: 0,
  }));
};

// Drain rate shared by the player, harvesters and unloading: a share of what's left, with a floor so it finishes.
export const drainStep = (amount) => Math.min(amount, Math.max(amount * PLANT_DRAIN_FRACTION, PLANT_DRAIN_MIN));

// Stores as much of `value` as fits in the plant (mutates it). Returns the amount accepted.
export const absorbIntoPlant = (plant, value) => {
  const accepted = Math.min(value, PLANT_CAPACITY - plant.stored);
  if (accepted > 0) plant.stored += accepted;
  return Math.max(accepted, 0);
};

// Drains one tick's worth from the plant (mutates it). Returns the amount drained.
export const drainPlant = (plant) => {
  if (plant.stored <= 0) return 0;
  const drained = drainStep(plant.stored);
  plant.stored -= drained;
  if (plant.stored < 1e-9) plant.stored = 0; // Clear float leftovers
  return drained;
};

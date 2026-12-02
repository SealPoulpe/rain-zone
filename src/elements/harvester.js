// Harvesters: carts (a red upward triangle on a box) that run along a track just below the RainZone.
// Each one drives under the fullest plant, drains it into its cargo, moves on to the next plant while it
// has room, then returns to the depot at the left edge and unloads its cargo into the player's total.
import { drainStep } from "./plant";

export const HARVESTER_WIDTH_PERCENT = 6; // 30px of the 500px RainZone. Keep in sync with .harvester in App.css.
const HARVESTER_SPEED = 0.3;              // Percent of the RainZone per tick
export const HARVESTER_CAPACITY = 20;     // Most cargo a harvester can carry, before Harvester Capacity research
const HARVESTER_DEPOT_X = 0;              // Where harvesters unload: the left edge of the play area

// The cart's box gets taller in proportion to its capacity (2x the capacity = 2x the height); its width
// and triangle stay the same. Applied via the --box-scale CSS variable.
export const cartBoxScaleFor = (capacity) => capacity / HARVESTER_CAPACITY;

export const createHarvester = (id) => ({
  id,
  xPercent: HARVESTER_DEPOT_X,
  cargo: 0,
  state: "seeking",     // seeking -> draining -> (seeking | returning) -> unloading -> seeking
  targetPlantId: null,
});

// Moves the harvester toward targetX at its speed. Returns true once it has arrived.
const moveHarvesterToward = (harvester, targetX) => {
  const distance = targetX - harvester.xPercent;
  if (Math.abs(distance) <= HARVESTER_SPEED) {
    harvester.xPercent = targetX;
    return true;
  }
  harvester.xPercent += Math.sign(distance) * HARVESTER_SPEED;
  return false;
};

// Advances one harvester by one tick, mutating it and the plants it drains.
// Returns the points it unloaded into the player's total this tick.
export const updateHarvester = (harvester, plants, allHarvesters, capacity) => {
  const target = plants.find((p) => p.id === harvester.targetPlantId);

  if (harvester.state === "seeking") {
    // Pick the fullest plant with something in it that no other harvester is already heading for
    if (!target || target.stored <= 0) {
      const claimed = allHarvesters
        .filter((other) => other !== harvester && other.targetPlantId !== null)
        .map((other) => other.targetPlantId);
      const candidates = plants.filter((p) => p.stored > 0 && !claimed.includes(p.id));
      const fullest = candidates.reduce((best, p) => (!best || p.stored > best.stored ? p : best), null);
      harvester.targetPlantId = fullest ? fullest.id : null;
    }
    const newTarget = plants.find((p) => p.id === harvester.targetPlantId);
    if (!newTarget) {
      // Nothing to collect: take any cargo home, otherwise wait at the depot
      if (harvester.cargo > 0) harvester.state = "returning";
      else moveHarvesterToward(harvester, HARVESTER_DEPOT_X);
      return 0;
    }
    const underPlantX = newTarget.xPercent + newTarget.widthPercent / 2 - HARVESTER_WIDTH_PERCENT / 2;
    if (moveHarvesterToward(harvester, underPlantX)) harvester.state = "draining";
    return 0;
  }

  if (harvester.state === "draining") {
    const room = capacity - harvester.cargo;
    if (target && target.stored > 0 && room > 0) {
      const drained = Math.min(drainStep(target.stored), room);
      target.stored -= drained;
      if (target.stored < 1e-9) target.stored = 0;
      harvester.cargo += drained;
    }
    const full = capacity - harvester.cargo < 1e-9;
    if (full || !target || target.stored <= 0) {
      harvester.targetPlantId = null;
      harvester.state = full ? "returning" : "seeking";
    }
    return 0;
  }

  if (harvester.state === "returning") {
    if (moveHarvesterToward(harvester, HARVESTER_DEPOT_X)) harvester.state = "unloading";
    return 0;
  }

  // Unloading at the depot
  const unloaded = drainStep(harvester.cargo);
  harvester.cargo -= unloaded;
  if (harvester.cargo < 1e-9) {
    harvester.cargo = 0;
    harvester.state = "seeking";
  }
  return unloaded;
};

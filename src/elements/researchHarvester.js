// Research harvester: a purple cart on the same track as the harvester. While it's owned, blocks that hit
// the ground stay on the floor as debris instead of vanishing. It drives to the nearest debris, scoops up
// any it passes under, and when full (or the floor is clear) drives to the right edge and unloads the
// processed debris into research points.
import { clamp } from "../utils";
import { BLOCK_SIZE_PERCENT } from "./block";
import { HARVESTER_WIDTH_PERCENT } from "./harvester";
import { drainStep } from "./plant";

const RESEARCH_HARVESTER_SPEED = 0.3;            // Percent of the RainZone per tick
export const RESEARCH_HARVESTER_CAPACITY = 20;   // Debris blocks carried per trip
const RESEARCH_HARVESTER_RESEARCH_FACTOR = 0.1;  // Research per processed block = this x its full value
const RESEARCH_HARVESTER_DEPOT_X = 100 - HARVESTER_WIDTH_PERCENT; // Right edge of the play area
export const DEBRIS_MAX = 200;                   // Floor limit; extra ground hits give instant research instead

export const createResearchHarvester = () => ({
  xPercent: RESEARCH_HARVESTER_DEPOT_X,
  cargoCount: 0,       // Debris blocks carried
  cargoResearch: 0,    // Research those blocks are worth
  state: "seeking",    // seeking -> returning -> unloading -> seeking
});

// A block that hit the ground, left lying on the floor for the research harvester.
export const createDebris = (id, block) => ({
  id,
  xPercent: block.xPercent,
  tint: block.tint,
  research: block.value * RESEARCH_HARVESTER_RESEARCH_FACTOR,
});

// Advances the research harvester by one tick, mutating it and removing debris it collects from `debris`.
// Returns the research it unloaded this tick.
export const updateResearchHarvester = (harvester, debris) => {
  const move = (targetX) => {
    const distance = targetX - harvester.xPercent;
    if (Math.abs(distance) <= RESEARCH_HARVESTER_SPEED) {
      harvester.xPercent = targetX;
      return true;
    }
    harvester.xPercent += Math.sign(distance) * RESEARCH_HARVESTER_SPEED;
    return false;
  };

  if (harvester.state === "seeking") {
    // Scoop up any debris directly above the cart, up to capacity
    for (let i = debris.length - 1; i >= 0 && harvester.cargoCount < RESEARCH_HARVESTER_CAPACITY; i--) {
      const piece = debris[i];
      const pieceCenter = piece.xPercent + BLOCK_SIZE_PERCENT / 2;
      if (pieceCenter >= harvester.xPercent && pieceCenter <= harvester.xPercent + HARVESTER_WIDTH_PERCENT) {
        harvester.cargoCount += 1;
        harvester.cargoResearch += piece.research;
        debris.splice(i, 1);
      }
    }
    if (harvester.cargoCount >= RESEARCH_HARVESTER_CAPACITY) {
      harvester.state = "returning";
      return 0;
    }
    // Head for the nearest remaining debris; if there is none, take any cargo home or wait at the depot
    const cartCenter = harvester.xPercent + HARVESTER_WIDTH_PERCENT / 2;
    const nearest = debris.reduce(
      (best, piece) =>
        !best || Math.abs(piece.xPercent - cartCenter) < Math.abs(best.xPercent - cartCenter) ? piece : best,
      null
    );
    if (nearest) {
      const underX = clamp(
        nearest.xPercent + BLOCK_SIZE_PERCENT / 2 - HARVESTER_WIDTH_PERCENT / 2,
        0,
        100 - HARVESTER_WIDTH_PERCENT
      );
      move(underX);
    } else if (harvester.cargoCount > 0) {
      harvester.state = "returning";
    } else {
      move(RESEARCH_HARVESTER_DEPOT_X);
    }
    return 0;
  }

  if (harvester.state === "returning") {
    if (move(RESEARCH_HARVESTER_DEPOT_X)) harvester.state = "unloading";
    return 0;
  }

  // Unloading at the right edge: research flows out at the same pace as the harvester's unloading
  const unloaded = drainStep(harvester.cargoResearch);
  harvester.cargoResearch -= unloaded;
  if (harvester.cargoResearch < 1e-9) {
    harvester.cargoResearch = 0;
    harvester.cargoCount = 0;
    harvester.state = "seeking";
  }
  return unloaded;
};

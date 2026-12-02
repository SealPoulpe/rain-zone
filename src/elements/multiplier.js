// Multiplier zones: outlined gold rectangles that drift diagonally and bounce off the walls,
// DVD-screensaver style. A block passing through one has its value multiplied (once per zone).
// Zones that touch can merge (Multiplier Merge Chance research). Positions and sizes are
// percentages of the RainZone.
import { clamp, randomBetween, randomDirection } from "../utils";

export const ZONE_MULTIPLIER = 1.1;
export const ZONE_COLOR = "#ffd54f";

// Speed is in percent of the RainZone per tick on each axis (ticks are 10ms, so 0.1 = 10%/sec).
const ZONE_SPEED = 0.1;

// Size ranges for zones created by the "Add Multiplier" control (percent of the RainZone).
// Width and height are picked independently, so zones vary in both size and shape.
// The minimums keep the "×1.1" label legible (40px x 30px).
const RANDOM_ZONE_MIN_WIDTH = 8;
const RANDOM_ZONE_MAX_WIDTH = 30;
const RANDOM_ZONE_MIN_HEIGHT = 6;
const RANDOM_ZONE_MAX_HEIGHT = 20;

// The free zone the player starts with
export const createInitialZones = () => [
  {
    id: "center",
    xPercent: 35,
    yPercent: 40,
    widthPercent: 30,
    heightPercent: 20,
    velocityX: ZONE_SPEED * randomDirection(),
    velocityY: ZONE_SPEED * randomDirection(),
    multiplier: ZONE_MULTIPLIER,
    color: ZONE_COLOR,
  },
];

// Creates a multiplier zone with a random size at a random position, kept fully inside the RainZone.
export const createRandomZone = (id) => {
  const widthPercent = randomBetween(RANDOM_ZONE_MIN_WIDTH, RANDOM_ZONE_MAX_WIDTH);
  const heightPercent = randomBetween(RANDOM_ZONE_MIN_HEIGHT, RANDOM_ZONE_MAX_HEIGHT);
  return {
    id,
    xPercent: Math.random() * (100 - widthPercent),
    yPercent: Math.random() * (100 - heightPercent),
    widthPercent,
    heightPercent,
    velocityX: ZONE_SPEED * randomDirection(),
    velocityY: ZONE_SPEED * randomDirection(),
    multiplier: ZONE_MULTIPLIER,
    color: ZONE_COLOR,
  };
};

// Moves a zone one tick along its velocity, bouncing off any wall it reaches.
export const moveZone = (zone) => {
  let { xPercent, yPercent, velocityX, velocityY } = zone;
  const maxX = 100 - zone.widthPercent;
  const maxY = 100 - zone.heightPercent;

  xPercent += velocityX;
  if (xPercent <= 0 || xPercent >= maxX) {
    xPercent = Math.min(Math.max(xPercent, 0), maxX);
    velocityX = -velocityX;
  }

  yPercent += velocityY;
  if (yPercent <= 0 || yPercent >= maxY) {
    yPercent = Math.min(Math.max(yPercent, 0), maxY);
    velocityY = -velocityY;
  }

  return { ...zone, xPercent, yPercent, velocityX, velocityY };
};

// True if two rectangular zones overlap.
const zonesOverlap = (a, b) =>
  a.xPercent < b.xPercent + b.widthPercent &&
  a.xPercent + a.widthPercent > b.xPercent &&
  a.yPercent < b.yPercent + b.heightPercent &&
  a.yPercent + a.heightPercent > b.yPercent;

// Combines two gold zones into one: multipliers multiply, size is the larger of each dimension,
// centered between the two (kept inside the RainZone), moving like the larger of the pair.
const mergeZones = (a, b, id) => {
  const widthPercent = Math.max(a.widthPercent, b.widthPercent);
  const heightPercent = Math.max(a.heightPercent, b.heightPercent);
  const centerX = (a.xPercent + a.widthPercent / 2 + b.xPercent + b.widthPercent / 2) / 2;
  const centerY = (a.yPercent + a.heightPercent / 2 + b.yPercent + b.heightPercent / 2) / 2;
  const larger = a.widthPercent * a.heightPercent >= b.widthPercent * b.heightPercent ? a : b;
  return {
    ...larger,
    id,
    xPercent: clamp(centerX - widthPercent / 2, 0, 100 - widthPercent),
    yPercent: clamp(centerY - heightPercent / 2, 0, 100 - heightPercent),
    widthPercent,
    heightPercent,
    multiplier: a.multiplier * b.multiplier,
  };
};

// Rolls merges for zone pairs that started touching this tick (pairs already touching last tick don't
// roll again). `previouslyTouching` is the set of pair keys returned by the previous call; `nextId`
// supplies unique ids for merged zones. Returns the resulting zones and this tick's touching pair keys.
export const mergeTouchingZones = (zones, previouslyTouching, mergeChance, nextId) => {
  const touching = new Set();
  const mergedAway = new Set();
  const mergedZones = [];
  for (let i = 0; i < zones.length; i++) {
    for (let j = i + 1; j < zones.length; j++) {
      const a = zones[i];
      const b = zones[j];
      if (!zonesOverlap(a, b)) continue;
      const pairKey = `${a.id}|${b.id}`;
      touching.add(pairKey);
      const firstContact = !previouslyTouching.has(pairKey);
      if (firstContact && !mergedAway.has(a.id) && !mergedAway.has(b.id) && Math.random() < mergeChance) {
        mergedAway.add(a.id);
        mergedAway.add(b.id);
        mergedZones.push(mergeZones(a, b, `merged-${nextId()}`));
      }
    }
  }
  return {
    zones: zones.filter((zone) => !mergedAway.has(zone.id)).concat(mergedZones),
    touching,
  };
};

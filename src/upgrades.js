// Upgrades: everything the player can buy.
//  - Shop items (left panel), bought with points.
//  - Research (right panel), bought with research points, which tune the elements' base values.
import { formatValue } from "./utils";
import { BLOCK_VALUE } from "./elements/block";
import { GENERATOR_SPAWN_INTERVAL_TICKS } from "./elements/generator";
import { BLOOM_MULTIPLIER } from "./elements/firework";
import { HARVESTER_CAPACITY } from "./elements/harvester";

// Exponential pricing: base x growth^count, rounded up to whole points.
export const exponentialCost = (baseCost, growth, count) => Math.ceil(baseCost * growth ** count);

// True when a control has a purchase limit and the player has reached it.
export const isMaxed = (control) => control.maxCount !== undefined && control.count >= control.maxCount;

// ---------------------------------------------------------------------------------------------------------
// Shop (left panel, bought with points)
// ---------------------------------------------------------------------------------------------------------

// Most shop items get this much more expensive with each one bought
const PURCHASE_COST_GROWTH = 1.15;

// Firework Chance: each one bought adds to the chance (rolled once per second) of launching a firework,
// and raises the cap on fireworks active at once.
const FIREWORK_CHANCE_PER_PURCHASE = 0.1;   // +10% launch chance per second for each one bought

export const getFireworkChance = (purchases) => Math.min(purchases.seed * FIREWORK_CHANCE_PER_PURCHASE, 1);

// Shop items, in panel order. `id` is the key in the purchases count. Items without a baseCost are free.
// `costGrowth` defaults to PURCHASE_COST_GROWTH. `name` may be a function of the current context.
const SHOP_ITEMS = [
  { id: "block", name: "Block", buttonLabel: "Add Block" },
  { id: "multiplier", name: "Multiplier", buttonLabel: "Add Multiplier", baseCost: 10 },
  { id: "generator", name: "Generator", buttonLabel: "Buy Generator", baseCost: 100 },
  {
    id: "seed",
    name: ({ fireworkChance }) => `Firework Chance (${Math.round(fireworkChance * 100)}%)`,
    buttonLabel: "Buy Chance",
    baseCost: 10,
    costGrowth: 1.5,
    maxCount: 10, // 10 x 10% = a launch every second
  },
  { id: "bouncer", name: "Bouncer", buttonLabel: "Buy Bouncer", baseCost: 50 },
  { id: "harvester", name: "Harvester", buttonLabel: "Buy Harvester", baseCost: 150, maxCount: 1 },
  {
    id: "researchHarvester",
    name: "Research Harvester",
    buttonLabel: "Buy Research Cart",
    baseCost: 300,
    maxCount: 1,
  },
];

// Starting purchase counts: zero of everything
export const INITIAL_PURCHASES = Object.fromEntries(SHOP_ITEMS.map((item) => [item.id, 0]));

// Builds the left panel's rows. `onPurchase(id, cost)` is called when the player can afford an item
// and hasn't hit its limit; it should spend the points and apply the item's effect.
export const buildShopControls = ({ purchases, total, fireworkChance, onPurchase }) =>
  SHOP_ITEMS.map((item) => {
    const count = purchases[item.id];
    const cost = item.baseCost
      ? exponentialCost(item.baseCost, item.costGrowth ?? PURCHASE_COST_GROWTH, count)
      : 0;
    const control = {
      id: item.id,
      name: typeof item.name === "function" ? item.name({ fireworkChance }) : item.name,
      count,
      cost,
      maxCount: item.maxCount,
      buttonLabel: item.buttonLabel,
    };
    control.onPurchase = () => {
      if (total < cost || isMaxed(control)) return;
      onPurchase(item.id, cost);
    };
    return control;
  });

// ---------------------------------------------------------------------------------------------------------
// Research (right panel, bought with research points)
// ---------------------------------------------------------------------------------------------------------

// Each level's cost is baseCost x RESEARCH_COST_GROWTH^level
const RESEARCH_COST_GROWTH = 1.5;
const RESEARCH_BLOCK_VALUE_PER_LEVEL = 0.5;        // + base value of every new block
const RESEARCH_MERGE_CHANCE_PER_LEVEL = 0.1;       // + chance two touching gold zones merge
const RESEARCH_GENERATOR_SPEED_PER_LEVEL = 0.25;   // + generator drop rate (as a fraction of the base rate)
const RESEARCH_FIREWORK_MULTIPLIER_PER_LEVEL = 1;  // + firework burst multiplier
const RESEARCH_HARVESTER_CAPACITY_PER_LEVEL = 10;  // + harvester storage

// Research items, in panel order. `key` is the key in the research levels; `describe` shows the current effect.
const RESEARCH_ITEMS = [
  {
    key: "blockValue",
    name: "Block Base Value",
    baseCost: 1,
    describe: (effects) => `Blocks start at ${formatValue(effects.blockBaseValue)}`,
  },
  {
    key: "mergeChance",
    name: "Multiplier Merge Chance",
    baseCost: 2,
    maxLevel: 10, // 10 x 10% = always merge
    describe: (effects) => `${Math.round(effects.mergeChance * 100)}% for touching zones to merge`,
  },
  {
    key: "generatorSpeed",
    name: "Generator Speed",
    baseCost: 2,
    describe: (effects) => `A block every ${formatValue(effects.generatorSpawnInterval / 100)}s`,
  },
  {
    key: "fireworkMultiplier",
    name: "Firework Multiplier",
    baseCost: 3,
    describe: (effects) => `Bursts are ×${formatValue(effects.fireworkMultiplier)}`,
  },
  {
    key: "harvesterCapacity",
    name: "Harvester Capacity",
    baseCost: 1,
    describe: (effects) => `Carries ${formatValue(effects.harvesterCapacity)}`,
  },
];

// Starting research levels: zero of everything
export const INITIAL_RESEARCH_LEVELS = Object.fromEntries(RESEARCH_ITEMS.map((item) => [item.key, 0]));

// The game values that research changes, given the current research levels.
export const getResearchEffects = (levels) => ({
  blockBaseValue: BLOCK_VALUE + levels.blockValue * RESEARCH_BLOCK_VALUE_PER_LEVEL,
  mergeChance: Math.min(levels.mergeChance * RESEARCH_MERGE_CHANCE_PER_LEVEL, 1),
  generatorSpawnInterval: Math.round(
    GENERATOR_SPAWN_INTERVAL_TICKS / (1 + levels.generatorSpeed * RESEARCH_GENERATOR_SPEED_PER_LEVEL)
  ),
  fireworkMultiplier: BLOOM_MULTIPLIER + levels.fireworkMultiplier * RESEARCH_FIREWORK_MULTIPLIER_PER_LEVEL,
  harvesterCapacity: HARVESTER_CAPACITY + levels.harvesterCapacity * RESEARCH_HARVESTER_CAPACITY_PER_LEVEL,
});

// Builds the right panel's rows. `onPurchase(key, cost)` is called when the player can afford a level
// and hasn't hit its limit; it should spend the research points and raise the level.
export const buildResearchControls = ({ researchLevels, research, effects, onPurchase }) =>
  RESEARCH_ITEMS.map((item) => {
    const level = researchLevels[item.key];
    const cost = exponentialCost(item.baseCost, RESEARCH_COST_GROWTH, level);
    const control = {
      id: item.key,
      name: item.name,
      description: item.describe(effects),
      count: level,
      cost,
      maxCount: item.maxLevel,
      buttonLabel: "Research",
    };
    control.onPurchase = () => {
      if (research < cost || isMaxed(control)) return;
      onPurchase(item.key, cost);
    };
    return control;
  });

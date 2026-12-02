import "./App.css";
import { useRef, useState } from "react";
import { useInterval } from "./useInterval";
import {
  BLOCK_SIZE_PERCENT,
  blockOverlapsArea,
  blockOverlapsCircle,
  blockOverlapsZone,
  boostBlock,
  createBlock,
  moveBlock,
} from "./elements/block";
import { createInitialZones, createRandomZone, mergeTouchingZones, moveZone } from "./elements/multiplier";
import { GENERATOR_HEIGHT_PERCENT, createGenerator, generatorSpawnX, moveGenerator } from "./elements/generator";
import { createPlayerSpawner, movePlayerSpawner, playerSpawnerSpawnX } from "./elements/playerSpawner";
import {
  FIREWORK_ROLL_INTERVAL_TICKS,
  SEED_BLOOM_THRESHOLD,
  SEED_RADIUS_PERCENT,
  bloomIsFinished,
  bloomRadius,
  createBloom,
  createFirework,
  easeBloomScale,
  fireworkIsOffscreen,
  hitBloom,
  moveFirework,
} from "./elements/firework";
import { createBouncer, moveBouncer } from "./elements/bouncer";
import {
  GROUND_POPUP_COLOR,
  GROUND_RESEARCH_FACTOR,
  absorbIntoPlant,
  createPlants,
  drainPlant,
  groundValueFor,
} from "./elements/plant";
import { createHarvester, updateHarvester } from "./elements/harvester";
import {
  DEBRIS_MAX,
  createDebris,
  createResearchHarvester,
  updateResearchHarvester,
} from "./elements/researchHarvester";
import { createPopup } from "./elements/popup";
import {
  INITIAL_PURCHASES,
  INITIAL_RESEARCH_LEVELS,
  buildResearchControls,
  buildShopControls,
  getFireworkChance,
  getResearchEffects,
} from "./upgrades";
import {
  Block,
  Bloom,
  Bouncer,
  DEBUG_POINTS,
  DEBUG_RESEARCH,
  Debris,
  Generator,
  Harvester,
  MultiplierZone,
  Plant,
  PlayerSpawner,
  PointsPopup,
  ResearchHarvester,
  ResearchPanel,
  Seed,
  SidePanel,
} from "./components";

// The game: side panel, the rain simulator, and the research panel.
// All game state lives here and is advanced once per tick (every 10ms) by processTick. Purchases made
// between ticks are queued in refs and applied on the next tick, so the tick is the only writer of the
// element lists.
const Game = () => {
  // Currencies and upgrades
  const [total, setTotal] = useState(0);              // Points: spent in the shop
  const [research, setResearch] = useState(0);        // Research points: spent on research
  const [purchases, setPurchases] = useState(INITIAL_PURCHASES);           // Times each shop item was bought
  const [researchLevels, setResearchLevels] = useState(INITIAL_RESEARCH_LEVELS); // Level of each research

  // Blocks
  const [blocks, setBlocks] = useState([]);           // Current blocks to render
  const [unusedKeys, setUnusedKeys] = useState([]);   // Block id keys that are available for reuse
  const keyIncr = useRef(0);                          // Reference for the largest key used
  const pendingSpawns = useRef(0);                    // Blocks requested by the player, spawned on the next tick
  const [playerSpawner, setPlayerSpawner] = useState(createPlayerSpawner); // Where "Add Block" drops blocks from

  // Multiplier zones
  const [zones, setZones] = useState(createInitialZones); // Active multiplier zones
  const zoneIdIncr = useRef(0);                       // Source of unique ids for player-added and merged zones
  const pendingZones = useRef(0);                     // Multipliers bought by the player, added on the next tick
  const touchingZonePairs = useRef(new Set());        // Zone pairs overlapping last tick (merge is rolled on first contact)

  // Generators
  const [generators, setGenerators] = useState([]);   // Automatic block spawners along the top
  const pendingGenerators = useRef(0);                // Generators bought by the player, added on the next tick
  const generatorIdIncr = useRef(0);                  // Source of unique ids for generators

  // Fireworks
  const [seeds, setSeeds] = useState([]);             // Firework shells in flight, waiting to be fed enough to burst
  const fireworkRollTicks = useRef(0);                // Ticks since the last firework launch roll
  const seedIdIncr = useRef(0);                       // Source of unique ids for firework shells
  const [blooms, setBlooms] = useState([]);           // Firework bursts: temporary circular multiplier zones

  // Bouncers
  const [bouncers, setBouncers] = useState([]);       // Horizontal panels near the bottom that bounce blocks back up
  const pendingBouncers = useRef(0);                  // Bouncers bought by the player, added on the next tick
  const bouncerIdIncr = useRef(0);                    // Source of unique ids for bouncers

  // Plants and harvesters
  const [plants, setPlants] = useState(createPlants); // Plots along the bottom that collect and store points
  const drainingPlantId = useRef(null);               // Id of the plant the player is holding down on, if any
  const [harvesters, setHarvesters] = useState([]);   // Carts below the play area that empty plants automatically
  const pendingHarvesters = useRef(0);                // Harvesters bought by the player, added on the next tick
  const harvesterIdIncr = useRef(0);                  // Source of unique ids for harvesters
  const [researchHarvester, setResearchHarvester] = useState(null); // Cart that turns floor debris into research
  const pendingResearchHarvester = useRef(false);     // Research harvester bought, added on the next tick
  const [debris, setDebris] = useState([]);           // Blocks lying on the floor, waiting for the research harvester
  const debrisIdIncr = useRef(0);                     // Source of unique ids for debris

  // Popups
  const [popups, setPopups] = useState([]);           // Floating "+N" labels for recently scored blocks
  const popupIdIncr = useRef(0);                      // Source of unique ids for popups

  // Values derived from upgrades
  const fireworkChance = getFireworkChance(purchases);
  const effects = getResearchEffects(researchLevels);

  const nextZoneId = () => {
    zoneIdIncr.current += 1;
    return zoneIdIncr.current;
  };

  const processTick = () => {
    const nowMs = Date.now();

    // Move blocks (gravity, ceiling, bouncers)
    const blocksWithUpdatedLocation = blocks.map((block) => moveBlock(block, bouncers));

    // Apply any multiplier zones the block has newly entered (each zone applies once per block).
    // Blooms use their current radius (still growing, and shrunk by hits). Each block a bloom boosts
    // shrinks it; vanishing blooms no longer boost.
    const bloomsThisTick = blooms
      .filter((bloom) => !bloomIsFinished(bloom, nowMs))
      .map((bloom) => ({ ...bloom }));
    bloomsThisTick.forEach((bloom) => {
      easeBloomScale(bloom);
      bloom.radiusPercent = bloomRadius(bloom, nowMs) * bloom.scale;
    });
    const activeAreas = [...zones, ...bloomsThisTick];
    blocksWithUpdatedLocation.forEach((block) => {
      activeAreas.forEach((zone) => {
        const isVanishing = zone.vanishingAt !== undefined && zone.vanishingAt !== null;
        if (!isVanishing && !block.boostedBy.includes(zone.id) && blockOverlapsArea(block, zone)) {
          boostBlock(block, zone);
          if (zone.shape === "circle") hitBloom(zone, nowMs);
        }
      });
    });

    // Fireworks: move the shells in flight, then feed them. Each block adds its value to a shell the
    // first time it touches it; shells that reach their threshold burst into a temporary circular
    // multiplier zone, and shells that finish their arc unfed are lost.
    const seedsWithProgress = seeds.map(moveFirework).filter((seed) => !fireworkIsOffscreen(seed));
    blocksWithUpdatedLocation.forEach((block) => {
      seedsWithProgress.forEach((seed) => {
        if (
          !block.seedsHit.includes(seed.id) &&
          blockOverlapsCircle(block, seed.xPercent, seed.yPercent, SEED_RADIUS_PERCENT)
        ) {
          seed.progress += block.value;
          block.seedsHit = [...block.seedsHit, seed.id];
        }
      });
    });
    const seedsAfterTick = [];
    const newBlooms = [];
    seedsWithProgress.forEach((seed) => {
      if (seed.progress >= SEED_BLOOM_THRESHOLD) {
        newBlooms.push(createBloom(seed, nowMs, effects.fireworkMultiplier));
      } else {
        seedsAfterTick.push(seed);
      }
    });
    // Once per second, roll the player's firework chance to launch a new shell
    fireworkRollTicks.current += 1;
    if (fireworkRollTicks.current >= FIREWORK_ROLL_INTERVAL_TICKS) {
      fireworkRollTicks.current = 0;
      // Fireworks on screen (shells in flight plus bursts still active) are capped at the number bought
      const activeFireworks = seedsAfterTick.length + bloomsThisTick.length + newBlooms.length;
      if (activeFireworks < purchases.seed && Math.random() < fireworkChance) {
        seedIdIncr.current += 1;
        seedsAfterTick.push(createFirework(seedIdIncr.current));
      }
    }
    setSeeds(seedsAfterTick);
    // Blooms update every tick (growth, shrink animation, hits), so always store the new list
    setBlooms([...bloomsThisTick, ...newBlooms]);

    // Score blocks that reached the bottom: absorbed by a plant, or hit the ground
    const blocksAfterTick = [];
    const debrisAfterTick = [...debris]; // Blocks lying on the floor (only while a research harvester is owned)
    const unusedKeysThisTick = [...unusedKeys]; // Copy so we don't mutate React state directly
    let earnedThisTick = 0;
    let researchThisTick = 0;
    const newPopups = [];
    const addPopup = (xPercent, yPercent, value, color) => {
      popupIdIncr.current += 1;
      newPopups.push(createPopup(popupIdIncr.current, xPercent, yPercent, value, color, nowMs));
    };
    const plantsAfterTick = plants.map((plant) => ({ ...plant }));
    blocksWithUpdatedLocation.forEach((block) => {
      const plant = plantsAfterTick.find((p) => blockOverlapsZone(block, p));
      if (plant) {
        // Absorbed into a plant, up to its capacity. Popup shows only what was stored.
        unusedKeysThisTick.push(block.key);
        const accepted = absorbIntoPlant(plant, block.value);
        if (accepted > 0) {
          addPopup(block.xPercent + BLOCK_SIZE_PERCENT / 2, plant.yPercent, accepted, block.color);
        }
      } else if (block.yPercent < 100) {
        blocksAfterTick.push(block);
      } else {
        // Missed every plant and hit the ground: scores straight to the total, at a reduced rate
        const groundValue = groundValueFor(block.value);
        unusedKeysThisTick.push(block.key);
        earnedThisTick += groundValue;
        if (researchHarvester && debrisAfterTick.length < DEBRIS_MAX) {
          // With a research harvester, the block stays on the floor as debris for it to collect and process
          debrisIdIncr.current += 1;
          debrisAfterTick.push(createDebris(debrisIdIncr.current, block));
        } else {
          researchThisTick += groundValue * GROUND_RESEARCH_FACTOR;
        }
        addPopup(block.xPercent + BLOCK_SIZE_PERCENT / 2, 100, groundValue, GROUND_POPUP_COLOR);
      }
    });

    // Drain the plant the player is holding down on
    const drainingPlant = plantsAfterTick.find((p) => p.id === drainingPlantId.current);
    if (drainingPlant) earnedThisTick += drainPlant(drainingPlant);

    // Harvesters: drive to plants, drain them into their cargo, then return to the depot and unload
    const harvestersAfterTick = harvesters.map((harvester) => ({ ...harvester }));
    for (let i = 0; i < pendingHarvesters.current; i++) {
      harvesterIdIncr.current += 1;
      harvestersAfterTick.push(createHarvester(harvesterIdIncr.current));
    }
    pendingHarvesters.current = 0;
    harvestersAfterTick.forEach((harvester) => {
      earnedThisTick += updateHarvester(harvester, plantsAfterTick, harvestersAfterTick, effects.harvesterCapacity);
    });
    setHarvesters(harvestersAfterTick);

    // Research harvester: sweep up debris from the floor and unload it at the right edge as research
    let researchHarvesterAfterTick = researchHarvester ? { ...researchHarvester } : null;
    if (pendingResearchHarvester.current && !researchHarvesterAfterTick) {
      researchHarvesterAfterTick = createResearchHarvester();
    }
    pendingResearchHarvester.current = false;
    if (researchHarvesterAfterTick) {
      researchThisTick += updateResearchHarvester(researchHarvesterAfterTick, debrisAfterTick);
    }
    setResearchHarvester(researchHarvesterAfterTick);
    setDebris(debrisAfterTick);

    setPlants(plantsAfterTick);

    // Add popups for scored blocks and drop expired ones (only touch state when something changed)
    if (newPopups.length > 0 || popups.some((p) => p.expiresAt <= nowMs)) {
      setPopups((prev) => [...prev.filter((p) => p.expiresAt > nowMs), ...newPopups]);
    }

    // Recycles an existing Block key if possible, or creates a new one.
    const provideKey = () => {
      if (unusedKeysThisTick.length === 0) {
        keyIncr.current += 1;
        return keyIncr.current;
      }
      return unusedKeysThisTick.pop();
    };
    const addNewBlock = (xPercent, yPercent) => {
      blocksAfterTick.push(createBlock(provideKey(), xPercent, yPercent, effects.blockBaseValue));
    };

    // Move the player's spawner, then drop any blocks requested since the last tick (via Add Block)
    // from where it is pointing, entering at the top edge of the RainZone.
    const playerSpawnerAfterTick = movePlayerSpawner(playerSpawner);
    for (let i = 0; i < pendingSpawns.current; i++) {
      addNewBlock(playerSpawnerSpawnX(playerSpawnerAfterTick), 0);
    }
    pendingSpawns.current = 0;
    setPlayerSpawner(playerSpawnerAfterTick);

    // Move generators, drop a block from any whose cooldown has run out, then add newly bought ones
    const generatorsAfterTick = generators.map((generator) => {
      const moved = moveGenerator(generator);
      if (moved.ticksUntilSpawn <= 0) {
        addNewBlock(generatorSpawnX(moved), GENERATOR_HEIGHT_PERCENT);
        return { ...moved, ticksUntilSpawn: effects.generatorSpawnInterval };
      }
      return { ...moved, ticksUntilSpawn: moved.ticksUntilSpawn - 1 };
    });
    for (let i = 0; i < pendingGenerators.current; i++) {
      generatorIdIncr.current += 1;
      generatorsAfterTick.push(createGenerator(generatorIdIncr.current));
    }
    pendingGenerators.current = 0;
    setGenerators(generatorsAfterTick);

    // Move bouncers and add newly bought ones
    const bouncersAfterTick = bouncers.map(moveBouncer);
    for (let i = 0; i < pendingBouncers.current; i++) {
      bouncerIdIncr.current += 1;
      bouncersAfterTick.push(createBouncer(bouncerIdIncr.current));
    }
    pendingBouncers.current = 0;
    setBouncers(bouncersAfterTick);

    // Drift the multiplier zones, add newly bought ones, then roll merges for pairs that just started touching
    const movedZones = zones.map(moveZone);
    for (let i = 0; i < pendingZones.current; i++) {
      movedZones.push(createRandomZone(`random-${nextZoneId()}`));
    }
    pendingZones.current = 0;
    const merged = mergeTouchingZones(movedZones, touchingZonePairs.current, effects.mergeChance, nextZoneId);
    touchingZonePairs.current = merged.touching;
    setZones(merged.zones);

    if (researchThisTick > 0) {
      setResearch((prev) => prev + researchThisTick);
    }
    if (earnedThisTick > 0) {
      setTotal((prev) => prev + earnedThisTick);
    }
    setUnusedKeys(unusedKeysThisTick);
    setBlocks(blocksAfterTick);
  };

  useInterval(processTick, 10);

  // What each shop item does when bought (queued for the next tick). Firework Chance has no immediate
  // effect: its chance and cap come from the purchase count.
  const shopEffects = {
    block: () => { pendingSpawns.current += 1; },
    multiplier: () => { pendingZones.current += 1; },
    generator: () => { pendingGenerators.current += 1; },
    bouncer: () => { pendingBouncers.current += 1; },
    harvester: () => { pendingHarvesters.current += 1; },
    researchHarvester: () => { pendingResearchHarvester.current = true; },
  };

  const shopControls = buildShopControls({
    purchases,
    total,
    fireworkChance,
    onPurchase: (id, cost) => {
      if (cost > 0) setTotal((prev) => prev - cost);
      setPurchases((prev) => ({ ...prev, [id]: prev[id] + 1 }));
      shopEffects[id]?.();
    },
  });

  const researchControls = buildResearchControls({
    researchLevels,
    research,
    effects,
    onPurchase: (key, cost) => {
      setResearch((prev) => prev - cost);
      setResearchLevels((prev) => ({ ...prev, [key]: prev[key] + 1 }));
    },
  });

  return (
    <div className="Game">
      <SidePanel
        total={total}
        controls={shopControls}
        onDebugAddPoints={() => setTotal((prev) => prev + DEBUG_POINTS)}
      />
      <main className="PlayArea">
        <div className="RainZone" key="rainzone" id="text">
          {zones.map((zone) => (
            <MultiplierZone key={zone.id} zone={zone} />
          ))}
          {blooms.map((bloom) => (
            <Bloom key={bloom.id} bloom={bloom} />
          ))}
          {seeds.map((seed) => (
            <Seed key={seed.id} seed={seed} />
          ))}
          <PlayerSpawner spawner={playerSpawner} />
          {researchHarvester && <ResearchHarvester harvester={researchHarvester} />}
          {debris.map((piece) => (
            <Debris key={piece.id} piece={piece} />
          ))}
          {harvesters.map((harvester) => (
            <Harvester key={harvester.id} harvester={harvester} capacity={effects.harvesterCapacity} />
          ))}
          {bouncers.map((bouncer) => (
            <Bouncer key={bouncer.id} bouncer={bouncer} />
          ))}
          {generators.map((generator) => (
            <Generator key={generator.id} generator={generator} />
          ))}
          {blocks.map((block) => (
            <Block key={block.key} block={block} />
          ))}
          {plants.map((plant) => (
            <Plant
              key={plant.id}
              plant={plant}
              onDrainStart={() => { drainingPlantId.current = plant.id; }}
              onDrainStop={() => {
                if (drainingPlantId.current === plant.id) drainingPlantId.current = null;
              }}
            />
          ))}
          {popups.map((popup) => (
            <PointsPopup key={popup.id} popup={popup} />
          ))}
        </div>
        <div className="debug-info">
          Number of Block IDs Used: {keyIncr.current}
        </div>
      </main>
      <ResearchPanel
        research={research}
        controls={researchControls}
        onDebugAddResearch={() => setResearch((prev) => prev + DEBUG_RESEARCH)}
      />
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <Game />
    </div>
  );
}

export default App;

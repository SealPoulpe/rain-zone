// The player's spawner: a triangle sitting just above the RainZone that sweeps side to side like a
// generator. "Add Block" drops blocks from the point it's aiming at. Same size and movement as a generator.
import { randomDirection } from "../utils";
import { GENERATOR_SPEED, GENERATOR_WIDTH_PERCENT, generatorSpawnX, moveGenerator } from "./generator";

export const createPlayerSpawner = () => ({
  xPercent: 50 - GENERATOR_WIDTH_PERCENT / 2,
  velocityX: GENERATOR_SPEED * randomDirection(),
});

export const movePlayerSpawner = moveGenerator;

// X position for a block so it drops centered under the spawner's tip.
export const playerSpawnerSpawnX = generatorSpawnX;

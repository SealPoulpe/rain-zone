// React components: how each element is drawn, plus the two side panels.
// Game logic lives in src/elements/; these only render state they're given.
import { Fragment } from "react";
import { formatValue } from "./utils";
import { isMaxed } from "./upgrades";
import { BLOCK_SIZE_PERCENT, blockAuraShadow } from "./elements/block";
import { BOUNCER_COLOR, BOUNCER_HEIGHT_PERCENT, BOUNCER_WIDTH_PERCENT, BOUNCER_Y_PERCENT } from "./elements/bouncer";
import {
  SEED_BLOOM_THRESHOLD,
  SEED_COLOR,
  SEED_RADIUS_PERCENT,
  bloomOpacity,
  bloomRadius,
  bloomSecondsLeft,
} from "./elements/firework";
import { cartBoxScaleFor } from "./elements/harvester";
import { PLANT_CAPACITY, PLANT_COLOR } from "./elements/plant";
import { RESEARCH_HARVESTER_CAPACITY } from "./elements/researchHarvester";

// Amounts granted by the debug buttons at the bottom of each panel (for testing)
export const DEBUG_POINTS = 10000;
export const DEBUG_RESEARCH = 100;

// ---------------------------------------------------------------------------------------------------------
// Play area
// ---------------------------------------------------------------------------------------------------------

// A falling block: tinted by the zones it has passed through, with a growing aura.
export const Block = ({ block }) => (
  <div
    className="block"
    style={{
      left: `${block.xPercent}%`,
      top: `${block.yPercent}%`,
      backgroundColor: `rgb(${block.tint.join(", ")})`,
      boxShadow: blockAuraShadow(block),
    }}
  />
);

// An outlined (unfilled) gold area that boosts blocks passing through it.
export const MultiplierZone = ({ zone }) => (
  <div
    className="multiplier-zone"
    style={{
      left: `${zone.xPercent}%`,
      top: `${zone.yPercent}%`,
      width: `${zone.widthPercent}%`,
      height: `${zone.heightPercent}%`,
      borderColor: zone.color,
      color: zone.color,
    }}
  >
    ×{formatValue(zone.multiplier)}
  </div>
);

// Automatic generator: a downward triangle along the top of the RainZone.
export const Generator = ({ generator }) => (
  <div className="generator" style={{ left: `${generator.xPercent}%` }} />
);

// The player's spawner: a white downward triangle just above the RainZone.
export const PlayerSpawner = ({ spawner }) => (
  <div className="player-spawner" style={{ left: `${spawner.xPercent}%` }} />
);

// Firework shell ("seed"): a pie that fills clockwise (conic gradient) as blocks feed it.
export const Seed = ({ seed }) => {
  const progressDeg = Math.min(seed.progress / SEED_BLOOM_THRESHOLD, 1) * 360;
  return (
    <div
      className="seed"
      style={{
        left: `${seed.xPercent - SEED_RADIUS_PERCENT}%`,
        top: `${seed.yPercent - SEED_RADIUS_PERCENT}%`,
        width: `${SEED_RADIUS_PERCENT * 2}%`,
        height: `${SEED_RADIUS_PERCENT * 2}%`,
        background: `conic-gradient(${SEED_COLOR} ${progressDeg}deg, rgba(255, 255, 255, 0.15) 0deg)`,
      }}
    />
  );
};

// Firework burst ("bloom"): an outlined circular multiplier zone with a countdown of its seconds left.
// Its size reflects growth and shrinking from hits; it flashes on hits and fades out as it vanishes.
export const Bloom = ({ bloom }) => {
  const nowMs = Date.now();
  const radius = bloomRadius(bloom, nowMs) * bloom.scale;
  return (
    <div
      className="bloom"
      style={{
        left: `${bloom.xPercent - radius}%`,
        top: `${bloom.yPercent - radius}%`,
        width: `${radius * 2}%`,
        height: `${radius * 2}%`,
        borderColor: bloom.color,
        color: bloom.color,
        opacity: bloomOpacity(bloom, nowMs),
      }}
    >
      <div>×{bloom.multiplier}</div>
      <div className="bloom-timer">{bloomSecondsLeft(bloom, nowMs)}s</div>
    </div>
  );
};

// Bouncer: a horizontal panel near the bottom of the RainZone.
export const Bouncer = ({ bouncer }) => (
  <div
    className="bouncer"
    style={{
      left: `${bouncer.xPercent}%`,
      top: `${BOUNCER_Y_PERCENT}%`,
      width: `${BOUNCER_WIDTH_PERCENT}%`,
      height: `${BOUNCER_HEIGHT_PERCENT}%`,
      backgroundColor: BOUNCER_COLOR,
    }}
  />
);

// Plant: outlined plot with a fill that grows upward as it stores points, and its stored amount on top.
// Holding the mouse (or a finger) down on it drains it; releasing or leaving it stops.
export const Plant = ({ plant, onDrainStart, onDrainStop }) => {
  const growthPercent = (plant.stored / PLANT_CAPACITY) * 100;
  return (
    <div
      className="plant"
      onMouseDown={onDrainStart}
      onMouseUp={onDrainStop}
      onMouseLeave={onDrainStop}
      onTouchStart={onDrainStart}
      onTouchEnd={onDrainStop}
      onTouchCancel={onDrainStop}
      title="Click and hold to drain"
      style={{
        left: `${plant.xPercent}%`,
        top: `${plant.yPercent}%`,
        width: `${plant.widthPercent}%`,
        height: `${plant.heightPercent}%`,
        borderColor: PLANT_COLOR,
      }}
    >
      <div className="plant-growth" style={{ height: `${growthPercent}%`, backgroundColor: PLANT_COLOR }} />
      <div className="plant-stored" style={{ color: PLANT_COLOR }}>
        {formatValue(plant.stored)}
      </div>
    </div>
  );
};

// Harvester: red upward triangle on a box showing its cargo, sitting just below the RainZone.
// The box fills from the bottom as cargo is collected, like a plant's growth fill.
// The box gets taller with the cart's capacity.
export const Harvester = ({ harvester, capacity }) => (
  <div className="harvester" style={{ left: `${harvester.xPercent}%`, "--box-scale": cartBoxScaleFor(capacity) }}>
    <div className="harvester-triangle" />
    <div className="harvester-body">
      <div className="harvester-fill" style={{ height: `${(harvester.cargo / capacity) * 100}%` }} />
      <span className="harvester-cargo">{formatValue(Math.floor(harvester.cargo))}</span>
    </div>
  </div>
);

// Research harvester: purple version of the harvester, showing how many debris blocks it's carrying.
export const ResearchHarvester = ({ harvester }) => (
  <div className="harvester research-harvester" style={{ left: `${harvester.xPercent}%` }}>
    <div className="harvester-triangle" />
    <div className="harvester-body">
      <div
        className="harvester-fill"
        style={{ height: `${(harvester.cargoCount / RESEARCH_HARVESTER_CAPACITY) * 100}%` }}
      />
      <span className="harvester-cargo">{harvester.cargoCount}</span>
    </div>
  </div>
);

// A block lying on the floor, waiting for the research harvester.
export const Debris = ({ piece }) => (
  <div
    className="block debris"
    style={{
      left: `${piece.xPercent}%`,
      top: `${100 - BLOCK_SIZE_PERCENT}%`,
      backgroundColor: `rgb(${piece.tint.join(", ")})`,
    }}
  />
);

// Small blocky "+N" label shown where a block was scored; floats up and fades via CSS animation.
export const PointsPopup = ({ popup }) => (
  <div
    className="points-popup"
    style={{
      left: `${popup.xPercent}%`,
      bottom: `calc(${100 - popup.yPercent}% + 4px)`,
      color: popup.color,
    }}
  >
    +{formatValue(popup.value)}
  </div>
);

// ---------------------------------------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------------------------------------

// 4-column grid of purchasable controls (name | cost | count | button), shared by both panels.
// `balance` is what the player can spend on these controls (points or research).
const ControlsGrid = ({ balance, controls, countHeader }) => (
  <div className="controls-grid">
    <div className="controls-header">Item</div>
    <div className="controls-header">Cost</div>
    <div className="controls-header">{countHeader}</div>
    <div className="controls-header" />
    {controls.map((control) => (
      <Fragment key={control.id}>
        <div className="control-name">
          {control.name}
          {control.description && <div className="control-description">{control.description}</div>}
        </div>
        <div className="control-cost">
          {isMaxed(control) ? "—" : control.cost > 0 ? formatValue(control.cost) : "Free"}
        </div>
        <div className="control-count">{control.count}</div>
        <button
          className="control-button"
          onClick={control.onPurchase}
          disabled={isMaxed(control) || balance < (control.cost || 0)}
        >
          {isMaxed(control) ? "Max" : control.buttonLabel}
        </button>
      </Fragment>
    ))}
  </div>
);

// Left-hand panel: points at the top, then the shop, with a debug button pinned to the bottom.
export const SidePanel = ({ total, controls, onDebugAddPoints }) => (
  <aside className="SidePanel">
    <div className="points">
      <div className="points-label">Points</div>
      <div className="points-value">{formatValue(total)}</div>
    </div>
    <ControlsGrid balance={total} controls={controls} countHeader="Owned" />
    <button className="debug-button" onClick={onDebugAddPoints}>
      Debug: +{formatValue(DEBUG_POINTS)} points
    </button>
  </aside>
);

// Right-hand panel: research points at the top, then research upgrades, with a debug button at the bottom.
export const ResearchPanel = ({ research, controls, onDebugAddResearch }) => (
  <aside className="SidePanel ResearchPanel">
    <div className="points">
      <div className="points-label">Research</div>
      <div className="points-value">{formatValue(research)}</div>
    </div>
    <ControlsGrid balance={research} controls={controls} countHeader="Level" />
    <button className="debug-button" onClick={onDebugAddResearch}>
      Debug: +{formatValue(DEBUG_RESEARCH)} research
    </button>
  </aside>
);

// Ember Ascent — tuning, palette and field geometry.
// One job: every number the game balances on lives here, so a tweak never
// means hunting through the physics or the renderer.
export const STEP = 1 / 60;

export const PALETTE = {
  skyTop: '#2e1a0c',
  skyBottom: '#4a2210',
  towerBrick: '#54301c',
  towerBrickDark: '#3c2012',
  mortarGlow: '#ff7a1a',
  wallEdge: '#ff9a3c',
  orb: '#ffb347',
  orbCore: '#fff3c4',
  goldenOrb: '#ffe45e',
  debris: '#6b3d22',
  debrisEdge: '#e07a35',
  playerBody: '#ff8c1a',
  playerCore: '#ffd23c',
  playerEye: '#1a0d08',
  hudText: '#ffe9c9',
  hudDim: '#c98a4b',
  updraft: 'rgba(255, 170, 60, 0.28)',
  danger: '#ff3b1f',
};

// Playfield, in screen space, recomputed on resize. The tower shaft sits in
// the middle of the screen; the brick walls frame it left and right.
export const FIELD = {
  wall: 0.16, // fraction of screen width taken by each side wall
  hudHeight: 76,
};

export const PLAYER = {
  radius: 17,
  width: 30,
  height: 38,
  riseSpeed: 96, // px/s the climber drifts upward on their own
  burstSpeed: 300, // px/s while the burst key / click is held
  burstDrain: 0.55, // seconds of burst per full ember meter
  steerSpeed: 330, // px/s sideways
  gravity: 150, // px/s^2 the climber sinks when idle
  invulnerableSeconds: 1.6,
};

export const WORLD = {
  lives: 3,
  waveHeight: 800, // px climbed per wave
  orbScore: 25,
  goldenOrbScore: 100,
  heightScorePerPx: 0.2,
  chainMax: 8,
  chainWindowSeconds: 6, // chain decays if no orb is grabbed in this long
  debrisBasePerSecond: 0.55,
  debrisPerWave: 0.3,
  debrisSpeedBase: 120,
  debrisSpeedPerWave: 18,
  orbSpacingPx: 260,
  updraftWidth: 110,
  updraftLift: 170,
};

export const SHOT_NAMES = ['cover', 'action', 'gameover'];

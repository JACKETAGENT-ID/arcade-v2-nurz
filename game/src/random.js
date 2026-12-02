// Ember Ascent — a small seeded generator so screenshot scenes and the
// live game can both be reproduced exactly from one number.
export function makeRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return function next() {
    // xorshift32: cheap, deterministic, good enough for spawn placement.
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** Integer in [min, max] from the generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Float in [min, max) from the generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array from the generator. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}

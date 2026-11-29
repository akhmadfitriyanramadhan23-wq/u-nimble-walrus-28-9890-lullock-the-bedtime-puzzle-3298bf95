// A tiny seeded random source (mulberry32) so a session is reproducible:
// the same seed shuffles the rings the same way, and the same seed puts the
// same stars in the same sky. Nothing here touches the DOM or the network.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// An integer in [min, max], from the seeded stream.
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

// A shuffled copy of an array, drawn from the seeded stream.
export function shuffled(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

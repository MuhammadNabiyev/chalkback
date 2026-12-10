/**
 * Join codes are four letters read off a projector from the back of a room, so
 * the alphabet drops vowels (no accidental words) and the letter L (looks like
 * I and 1). 19 letters give 130,321 codes; uniqueness is only needed among live
 * sessions.
 */
export const CODE_ALPHABET = "BCDFGHJKMNPQRSTVWXZ";

export function generateJoinCode(random: () => number = defaultRandom): string {
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    out += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return out;
}

function defaultRandom(): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 0x1_0000_0000;
  }
  return Math.random();
}

/** What a student typed, as a join code, or null when it cannot be one. Case and spaces do not matter. */
export function normalizeJoinCode(input: string): string | null {
  const code = input.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return /^[A-Z0-9]{4}$/.test(code) ? code : null;
}

/** The code of the always-on demo session. It is the only code with vowels. */
export const DEMO_CODE = "DEMO";

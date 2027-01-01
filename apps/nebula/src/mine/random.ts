/** Godot's `RandomNumberGenerator` (PCG32), draw for draw, as a double precision build has it. */
const MASK = (1n << 64n) - 1n;
const MULTIPLIER = 6364136223846793005n;
const INCREMENT = (1442695040888963407n << 1n) | 1n;

export class Random {
  private state = 0n;

  constructor(seed: number) {
    this.next();
    this.state = (this.state + BigInt(seed)) & MASK;
    this.next();
  }

  next(): number {
    const old = this.state;
    this.state = (old * MULTIPLIER + INCREMENT) & MASK;
    const shifted = Number((((old >> 18n) ^ old) >> 27n) & 0xffffffffn);
    const turn = Number(old >> 59n);
    return ((shifted >>> turn) | (shifted << (-turn & 31))) >>> 0;
  }

  /** Below 1, in single precision, as `randf`. */
  float(): number {
    const first = this.next();
    if (first === 0) return 0;
    return Math.fround((this.next() | 0x80000001) >>> 0) * 2 ** (-32 - Math.clz32(first));
  }

  /** Below 1, in double precision. */
  private double(): number {
    const first = this.next();
    if (first === 0) return 0;
    const high = BigInt(this.next());
    const significand = (high << 32n) | BigInt(this.next()) | 0x8000000000000001n;
    return Number(significand) * 2 ** (-64 - Math.clz32(first));
  }

  /** As `randf_range`. */
  between(from: number, to: number): number {
    return this.double() * (to - from) + from;
  }

  /** As `randi_range`. */
  whole(from: number, to: number): number {
    if (from === to) return from;
    const bound = Math.abs(to - from) + 1;
    const least = (0x100000000 - bound) % bound;
    let drawn = this.next();
    while (drawn < least) drawn = this.next();
    return Math.min(from, to) + (drawn % bound);
  }
}

/**
 * quantum_engine_v7.6 (TypeScript Port)
 * Standalone statevector quantum simulator with presets and basic NISQ noise.
 * License: MIT
 */

export class Complex {
  re: number;
  im: number;

  constructor(re = 0, im = 0) {
    this.re = re;
    this.im = im;
  }

  add(other: Complex): Complex {
    return new Complex(this.re + other.re, this.im + other.im);
  }

  sub(other: Complex): Complex {
    return new Complex(this.re - other.re, this.im - other.im);
  }

  mul(other: Complex): Complex {
    return new Complex(
      this.re * other.re - this.im * other.im,
      this.re * other.im + this.im * other.re
    );
  }

  scale(s: number): Complex {
    return new Complex(this.re * s, this.im * s);
  }

  absSq(): number {
    return this.re * this.re + this.im * this.im;
  }
}

export type SingleGateName = 'H' | 'X' | 'Y' | 'Z' | 'S' | 'T';
export type QuantumMatrix = [[Complex, Complex], [Complex, Complex]];

export interface GateHistoryEntry {
  gate: string;
  targets: number[];
  angle?: number;
}

const INV_SQRT2 = 1 / Math.SQRT2;

export const GATES: Record<SingleGateName, QuantumMatrix> = {
  H: [
    [new Complex(INV_SQRT2, 0), new Complex(INV_SQRT2, 0)],
    [new Complex(INV_SQRT2, 0), new Complex(-INV_SQRT2, 0)],
  ],
  X: [
    [new Complex(0, 0), new Complex(1, 0)],
    [new Complex(1, 0), new Complex(0, 0)],
  ],
  Y: [
    [new Complex(0, 0), new Complex(0, -1)],
    [new Complex(0, 1), new Complex(0, 0)],
  ],
  Z: [
    [new Complex(1, 0), new Complex(0, 0)],
    [new Complex(0, 0), new Complex(-1, 0)],
  ],
  S: [
    [new Complex(1, 0), new Complex(0, 0)],
    [new Complex(0, 0), new Complex(0, 1)],
  ],
  T: [
    [new Complex(1, 0), new Complex(0, 0)],
    [new Complex(0, 0), new Complex(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4))],
  ],
};

export function rzMatrix(theta: number): QuantumMatrix {
  const half = theta / 2;
  return [
    [new Complex(Math.cos(-half), Math.sin(-half)), new Complex(0, 0)],
    [new Complex(0, 0), new Complex(Math.cos(half), Math.sin(half))],
  ];
}

export interface QuantumNoiseOptions {
  depolarizingProb?: number;
  readoutErrorProb?: number;
}

export class QuantumEngineV76 {
  numQubits: number;
  dim: number;
  noise: {
    depolarizingProb: number;
    readoutErrorProb: number;
  };
  state: Complex[] = [];
  history: GateHistoryEntry[] = [];

  constructor(numQubits: number, options: QuantumNoiseOptions = {}) {
    if (!Number.isInteger(numQubits) || numQubits < 1 || numQubits > 14) {
      throw new Error('numQubits must be an integer between 1 and 14.');
    }
    this.numQubits = numQubits;
    this.dim = 1 << numQubits;
    this.noise = {
      depolarizingProb: options.depolarizingProb ?? 0,
      readoutErrorProb: options.readoutErrorProb ?? 0,
    };
    this.reset();
  }

  reset(): this {
    this.state = Array.from({ length: this.dim }, (_, idx) =>
      idx === 0 ? new Complex(1, 0) : new Complex(0, 0)
    );
    this.history = [];
    return this;
  }

  private _assertQubit(q: number): void {
    if (!Number.isInteger(q) || q < 0 || q >= this.numQubits) {
      throw new Error(`Qubit index ${q} out of range (0..${this.numQubits - 1}).`);
    }
  }

  private _maybeApplyDepolarizing(target: number): void {
    const p = this.noise.depolarizingProb;
    if (p <= 0 || Math.random() >= p) return;
    const paulis: SingleGateName[] = ['X', 'Y', 'Z'];
    const chosen = paulis[Math.floor(Math.random() * paulis.length)];
    const matrix = GATES[chosen];
    const step = 1 << target;
    const next = new Array<Complex>(this.dim);

    for (let base = 0; base < this.dim; base += step * 2) {
      for (let offset = 0; offset < step; offset++) {
        const i0 = base + offset;
        const i1 = i0 + step;
        const a0 = this.state[i0];
        const a1 = this.state[i1];
        next[i0] = matrix[0][0].mul(a0).add(matrix[0][1].mul(a1));
        next[i1] = matrix[1][0].mul(a0).add(matrix[1][1].mul(a1));
      }
    }
    this.state = next;
  }

  applySingleMatrix(matrix: QuantumMatrix, target: number): this {
    this._assertQubit(target);
    const step = 1 << target;
    const next = new Array<Complex>(this.dim);

    for (let base = 0; base < this.dim; base += step * 2) {
      for (let offset = 0; offset < step; offset++) {
        const i0 = base + offset;
        const i1 = i0 + step;
        const a0 = this.state[i0];
        const a1 = this.state[i1];

        next[i0] = matrix[0][0].mul(a0).add(matrix[0][1].mul(a1));
        next[i1] = matrix[1][0].mul(a0).add(matrix[1][1].mul(a1));
      }
    }

    this.state = next;
    this._maybeApplyDepolarizing(target);
    return this;
  }

  h(q: number): this {
    this.history.push({ gate: 'H', targets: [q] });
    return this.applySingleMatrix(GATES.H, q);
  }

  x(q: number): this {
    this.history.push({ gate: 'X', targets: [q] });
    return this.applySingleMatrix(GATES.X, q);
  }

  y(q: number): this {
    this.history.push({ gate: 'Y', targets: [q] });
    return this.applySingleMatrix(GATES.Y, q);
  }

  z(q: number): this {
    this.history.push({ gate: 'Z', targets: [q] });
    return this.applySingleMatrix(GATES.Z, q);
  }

  s(q: number): this {
    this.history.push({ gate: 'S', targets: [q] });
    return this.applySingleMatrix(GATES.S, q);
  }

  t(q: number): this {
    this.history.push({ gate: 'T', targets: [q] });
    return this.applySingleMatrix(GATES.T, q);
  }

  rz(q: number, theta: number): this {
    this.history.push({ gate: 'RZ', targets: [q], angle: theta });
    return this.applySingleMatrix(rzMatrix(theta), q);
  }

  cnot(control: number, target: number): this {
    this._assertQubit(control);
    this._assertQubit(target);
    if (control === target) {
      throw new Error('Control and target qubits must differ.');
    }

    this.history.push({ gate: 'CNOT', targets: [control, target] });
    const controlMask = 1 << control;
    const targetMask = 1 << target;
    const next = [...this.state];

    for (let idx = 0; idx < this.dim; idx++) {
      if ((idx & controlMask) !== 0 && (idx & targetMask) === 0) {
        const flipped = idx | targetMask;
        const tmp = next[idx];
        next[idx] = next[flipped];
        next[flipped] = tmp;
      }
    }

    this.state = next;
    this._maybeApplyDepolarizing(control);
    this._maybeApplyDepolarizing(target);
    return this;
  }

  bell(q0 = 0, q1 = 1): this {
    this.reset();
    return this.h(q0).cnot(q0, q1);
  }

  ghz(): this {
    this.reset();
    this.h(0);
    for (let q = 1; q < this.numQubits; q++) {
      this.cnot(0, q);
    }
    return this;
  }

  probabilities(): number[] {
    return this.state.map((amp) => amp.absSq());
  }

  normSquared(): number {
    return this.probabilities().reduce((acc, p) => acc + p, 0);
  }

  formatBitstring(index: number): string {
    return index.toString(2).padStart(this.numQubits, '0');
  }

  sample(shots = 1024): Record<string, number> {
    const probs = this.probabilities();
    const counts: Record<string, number> = {};
    const readoutErr = this.noise.readoutErrorProb;

    for (let s = 0; s < shots; s++) {
      const r = Math.random();
      let acc = 0;
      let outcome = probs.length - 1;
      for (let i = 0; i < probs.length; i++) {
        acc += probs[i];
        if (r <= acc) {
          outcome = i;
          break;
        }
      }

      if (readoutErr > 0) {
        for (let q = 0; q < this.numQubits; q++) {
          if (Math.random() < readoutErr) {
            outcome ^= 1 << q;
          }
        }
      }

      const bits = this.formatBitstring(outcome);
      counts[bits] = (counts[bits] || 0) + 1;
    }

    return counts;
  }
}

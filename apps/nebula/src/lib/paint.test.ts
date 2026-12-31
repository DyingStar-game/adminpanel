import { expect, it, vi } from 'vitest';
import { baseColor, drawPaint, zoneColor } from './paint';
import rocks from './rocks.json';

const zone = { rock: null, color: null, outline: null };

it('makes a body of the rock its scene names, else keeps its colour on the star map', () => {
  expect(baseColor('tarsis_3', '#123456')).not.toBe('#123456');
  expect(baseColor('tarsis_1', '#123456')).toBe('#123456');
  expect(baseColor('constructor', '#123456')).toBe('#123456');
  expect(Object.values(rocks.bodies).every((rock) => Object.hasOwn(rocks.colors, rock))).toBe(true);
});

it('paints a zone in its rock, else its colour, and leaves out what it does not know', () => {
  const base = '#808080';
  expect(zoneColor({ ...zone, rock: 'corundum_red', color: '#00ff00' }, base)).toBe(
    zoneColor({ ...zone, rock: 'corundum_red' }, base),
  );
  expect(zoneColor({ ...zone, color: '#808080' }, base)).toBe(base);
  expect(zoneColor({ ...zone, rock: 'constructor', color: 'red' }, base)).toBeNull();
});

it('fills the ground first, then each zone over it', () => {
  const order: string[] = [];
  const ctx = {
    fillStyle: '',
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    lineTo: vi.fn(),
    fillRect() {
      order.push(`all ${this.fillStyle}`);
    },
    fill() {
      order.push(`zone ${this.fillStyle}`);
    },
  };
  const outline = [0, 0, 65_536, 0, 65_536, 32_768];
  const paint = { zones: [{ ...zone, color: '#808080', outline }, zone], roads: [] };
  drawPaint(ctx as unknown as CanvasRenderingContext2D, 128, paint, '#808080');
  expect(order).toEqual(['all #808080', 'zone #808080']);
  expect(ctx.lineTo.mock.calls).toEqual([
    [0, 0],
    [128, 0],
    [128, 64],
  ]);
});

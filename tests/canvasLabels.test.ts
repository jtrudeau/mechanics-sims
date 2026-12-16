import { describe, expect, it } from 'vitest';
import {
  CSS_VAR_FALLBACKS,
  createSceneLayout,
  drawMixedText,
  measureMixedText,
  placeLabelBeside,
  placeLabelBeyond,
  placeTipLabel,
} from '../src/components/physics/drawUtils';

function stubCanvasCtx(): CanvasRenderingContext2D {
  return {
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    fill: () => {},
    fillText: () => {},
    strokeText: () => {},
    measureText: (text: string) => ({ width: text.length * 9 } as TextMetrics),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    textBaseline: 'middle',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;
}

describe('canvas palette fallbacks', () => {
  it('matches the stylesheet tokens that had drifted', () => {
    expect(CSS_VAR_FALLBACKS['--color-vel']).toBe('#047857');
    expect(CSS_VAR_FALLBACKS['--color-accel']).toBe('#5b21b6');
    expect(CSS_VAR_FALLBACKS['--color-accel-radial']).toBe('#9a3412');
    expect(CSS_VAR_FALLBACKS['--color-accel-tangential']).toBe('#9f1239');
  });
});

describe('measureMixedText and anti-cramping SceneLayout', () => {
  it('accounts for vector harpoons, subscripts, and superscripts in height bounds', () => {
    const ctx = stubCanvasCtx();
    const plain = measureMixedText(ctx, [{ text: 'F', italic: true }], 18);
    const full = measureMixedText(
      ctx,
      [
        { text: 'F', italic: true, vector: true },
        { text: 'k', subscript: true },
        { text: '2', superscript: true },
      ],
      18
    );
    expect(full.ascent).toBeGreaterThan(plain.ascent);
    expect(full.descent).toBeGreaterThan(plain.descent);
    expect(full.width).toBeGreaterThan(plain.width);
  });

  it('steps a vector label onto a clear normal lane when an obstacle blocks the tip', () => {
    const ctx = stubCanvasCtx();
    const scene = createSceneLayout(500, 400, 10);
    // Pulley obstacle directly past the tip at (220, 120)
    scene.addCircle(232, 120, 22, 4);

    const placed = scene.placeVectorLabel(
      ctx,
      [{ text: 'T', italic: true, vector: true }],
      {
        originX: 160,
        originY: 120,
        tipX: 205,
        tipY: 120,
        angle: 0,
        fontSize: 18,
      }
    );

    // Must not overlap the pulley bounding box [206, 94]..[258, 146]
    const overlapsPulley =
      placed.box.right > 206 &&
      placed.box.left < 258 &&
      placed.box.bottom > 94 &&
      placed.box.top < 146;
    expect(overlapsPulley).toBe(false);
  });

  it('prevents two close parallel vector labels from overlapping each other', () => {
    const ctx = stubCanvasCtx();
    const scene = createSceneLayout(500, 400, 10);

    const first = scene.drawVectorWithLabel(ctx, {
      x: 100,
      y: 200,
      len: 70,
      angle: 0,
      color: '#1d4ed8',
      label: [{ text: 'v', italic: true, vector: true }],
      fontSize: 18,
    });
    const second = scene.drawVectorWithLabel(ctx, {
      x: 100,
      y: 206,
      len: 70,
      angle: 0,
      color: '#9f1239',
      label: [
        { text: 'a', italic: true, vector: true },
        { text: 't', subscript: true },
      ],
      fontSize: 18,
    });

    expect(first.labelBox).not.toBeNull();
    expect(second.labelBox).not.toBeNull();
    const b1 = first.labelBox!;
    const b2 = second.labelBox!;
    const overlapX = Math.min(b1.right, b2.right) - Math.max(b1.left, b2.left);
    const overlapY = Math.min(b1.bottom, b2.bottom) - Math.max(b1.top, b2.top);
    expect(overlapX > 0 && overlapY > 0).toBe(false);
  });
  it('resets ctx.textAlign to left inside drawMixedText so centered callers do not overlap segments', () => {
    const drawnAligns: CanvasTextAlign[] = [];
    const ctx = stubCanvasCtx();
    ctx.textAlign = 'center';
    ctx.fillText = (() => {
      drawnAligns.push(ctx.textAlign);
    }) as CanvasRenderingContext2D['fillText'];

    drawMixedText(
      ctx,
      100,
      50,
      [
        { text: 'θ', italic: true },
        { text: 'c', subscript: true, italic: true },
        { text: ' = 21.8°' },
      ],
      { align: 'center', baseline: 'middle' }
    );

    expect(drawnAligns).toEqual(['left', 'left', 'left']);
  });
});

describe('placeTipLabel', () => {
  it('places a rightward label past the tip', () => {
    const place = placeTipLabel(100, 50, 0, 12);
    expect(place.x).toBeCloseTo(112);
    expect(place.y).toBeCloseTo(50);
    expect(place.align).toBe('left');
    expect(place.baseline).toBe('middle');
  });

  it('places a leftward label past the tip', () => {
    const place = placeTipLabel(100, 50, Math.PI, 12);
    expect(place.x).toBeCloseTo(88);
    expect(place.y).toBeCloseTo(50);
    expect(place.align).toBe('right');
    expect(place.baseline).toBe('middle');
  });

  it('places a downward label past the tip', () => {
    const place = placeTipLabel(100, 50, Math.PI / 2, 12);
    expect(place.x).toBeCloseTo(100);
    expect(place.y).toBeCloseTo(62);
    expect(place.align).toBe('center');
    expect(place.baseline).toBe('top');
  });

  it('places an upward label past the tip', () => {
    const place = placeTipLabel(100, 50, -Math.PI / 2, 12);
    expect(place.x).toBeCloseTo(100);
    expect(place.y).toBeCloseTo(38);
    expect(place.align).toBe('center');
    expect(place.baseline).toBe('bottom');
  });
});

describe('placeLabelBeyond', () => {
  it('keeps a short arrow label clear of the body', () => {
    const place = placeLabelBeyond(0, 0, 4, 0, 0, 12, 40);
    expect(place.x).toBeCloseTo(40);
    expect(place.y).toBeCloseTo(0);
    expect(place.align).toBe('left');
  });

  it('stays a gap past a long arrow tip', () => {
    const place = placeLabelBeyond(0, 0, 80, 0, 0, 12, 40);
    expect(place.x).toBeCloseTo(92);
    expect(place.y).toBeCloseTo(0);
  });
});

describe('placeLabelBeside', () => {
  it('offsets a short inward label off the shaft', () => {
    const place = placeLabelBeside(0, 0, -4, 0, Math.PI, 22, 26);
    expect(place.x).toBeCloseTo(-22);
    expect(place.y).toBeCloseTo(-26);
    expect(place.baseline).toBe('bottom');
  });
});

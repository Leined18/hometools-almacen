import { Box, digitsIn } from './price-label';

describe('digitsIn', () => {
  /** Rectángulos oscuros sobre claro, o al revés. */
  function image(boxes: Box[], [paper, ink] = [240, 20]): ImageData {
    const [width, height] = [200, 100];
    const data = new Uint8ClampedArray(width * height * 4).fill(paper);
    for (const { x0, x1, y0, y1 } of boxes) {
      for (let y = y0; y < y1; y++) data.fill(ink, (y * width + x0) * 4, (y * width + x1) * 4);
    }
    return { data, width, height } as ImageData;
  }
  const three = { x0: 10, x1: 40, y0: 10, y1: 90 };
  const comma = { x0: 44, x1: 50, y0: 80, y1: 95 };
  const four = { x0: 54, x1: 74, y0: 12, y1: 52 };
  const nine = { x0: 78, x1: 98, y0: 12, y1: 52 };
  const sign = { x0: 110, x1: 130, y0: 12, y1: 50 };

  it('separates the euros from the smaller cents', () => {
    const digits = { euros: [three], cents: [four, nine] };
    expect(digitsIn(image([three, comma, four, nine, sign]))).toEqual(digits);
    expect(digitsIn(image([three, four, nine], [20, 240]))).toEqual(digits);
  });

  it('takes the biggest price and leaves out the one per kilo', () => {
    const small = [130, 138, 150].map((x0) => ({ x0, x1: x0 + 6, y0: 80, y1: 92 }));
    const dot = { x0: 146, x1: 148, y0: 90, y1: 94 };
    const nine = { x0: 54, x1: 80, y0: 10, y1: 90 };
    const zero = { ...nine, x0: 84, x1: 110 };
    // Todas iguales: los céntimos son los de detrás de la coma.
    expect(digitsIn(image([...small, dot, three, comma, nine, zero]))).toEqual({
      euros: [three],
      cents: [nine, zero],
    });
  });

  it('does not guess when they are all the same size or something is missing', () => {
    expect(digitsIn(image([three, { ...three, x0: 50, x1: 80 }]))).toBeNull();
    expect(digitsIn(image([three, four]))).toBeNull();
    expect(digitsIn(image([]))).toBeNull();
  });
});

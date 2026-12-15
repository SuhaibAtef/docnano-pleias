export function argmax(values: Float32Array): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}

export const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

export function decodeCtc(logits: Float32Array, length: number, classes: number, vocab: string[]) {
  let text = "", previous = 0, previousToken = "", confidence = 0;
  for (let frame = 0; frame < length; frame++) {
    const row = logits.subarray(frame * classes, (frame + 1) * classes);
    const best = argmax(row);
    let denominator = 0;
    for (const value of row) denominator += Math.exp(value - row[best]);
    confidence += 1 / denominator;
    if (best !== previous && best > 1) {
      const token = vocab[best - 2] ?? "";
      if (/^\\\p{L}+$/u.test(previousToken) && /^\p{L}/u.test(token)) text += " ";
      text += token;
      previousToken = token;
    }
    if (best !== previous && best === 1) previousToken = "";
    previous = best;
  }
  return { text: text.trim(), confidence: length ? confidence / length : 0 };
}

export function logicalRtl(text: string) {
  const reverse = (value: string) => Array.from(value).reverse().join("");
  return reverse(text).replace(/[0-9A-Za-z\u00c0-\u024f.,:;%/+()\-]+(?: [0-9A-Za-z\u00c0-\u024f.,:;%/+()\-]+)*/g, reverse);
}

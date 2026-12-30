/* Pure pixel processing and inference. Inputs never leave the calling context. */
(function (scope) {
  'use strict';
  const clip = (n, lo, hi) => (n < lo ? lo : n > hi ? hi : n);
  const imageMean = [0.48145466, 0.4578275, 0.40821073];
  const imageStd = [0.26862954, 0.26130258, 0.27577711];
  const detectMean = [0.485, 0.456, 0.406],
    detectStd = [0.229, 0.224, 0.225];
  const center = [0.5, 0.5, 0.5];
  const whole = (im) => ({ cx: im.w / 2, cy: im.h / 2, w: im.w, h: im.h, angle: 0 });
  const degrees = Math.PI / 180;

  // Rectify a rotated region directly into the model's RGB, planar float tensor.
  // Keeping this independent of Canvas also permits the exact same CPU tests in Node.
  function sample(
    im,
    box,
    W,
    H,
    mean,
    std,
    output = new Float32Array(W * H * 3),
    stride = W,
    offset = 0,
  ) {
    const { data, w, h } = im;
    const stepX = box.w / W,
      stepY = box.h / H,
      c = Math.cos(box.angle || 0),
      s = Math.sin(box.angle || 0);
    const plane = stride * H;
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5 - H / 2) * stepY;
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5 - W / 2) * stepX;
        const sx = clip(box.cx + u * c - v * s - 0.5, 0, w - 1);
        const sy = clip(box.cy + u * s + v * c - 0.5, 0, h - 1);
        const xx = sx | 0,
          yy = sy | 0,
          fx = sx - xx,
          fy = sy - yy;
        const p = (yy * w + xx) * 4,
          q = p + (xx === w - 1 ? 0 : 4),
          jump = yy === h - 1 ? 0 : w * 4;
        let dest = offset + y * stride + x;
        for (let ch = 0; ch < 3; ch++, dest += plane) {
          const a = p + ch,
            b = q + ch;
          const t =
            (data[a] * (1 - fx) + data[b] * fx) * (1 - fy) +
            (data[a + jump] * (1 - fx) + data[b + jump] * fx) * fy;
          output[dest] = (t / 255 - mean[ch]) / std[ch];
        }
      }
    }
    return output;
  }

  function isBlank({ data }) {
    let sum = 0,
      sq = 0,
      n = 0;
    for (let i = 0; i < data.length; i += 4 * 17) {
      const c = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      sum += c;
      sq += c * c;
      n++;
    }
    return n === 0 || sq / n - (sum / n) ** 2 < 22;
  }

  function rank(input, labels, vectors) {
    if (vectors.length !== labels.length * input.length) throw new Error('catalog mismatch');
    return labels
      .map((id, i) => {
        let score = 0,
          start = i * input.length;
        for (let j = 0; j < input.length; j++) score += input[j] * vectors[start + j];
        return { id, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  async function classify(im, run, labels, vectors, report = () => {}, focus = false) {
    if (isBlank(im)) return { picks: [], extras: [], reject: true };
    const short = Math.min(im.w, im.h),
      long = Math.max(im.w, im.h);
    const crop = { ...whole(im), w: short, h: short };
    const patches = [crop];
    if (long / short > 1.15) {
      // Keep some peripheral context without forcing tall phone photos into a square.
      patches.push({ ...whole(im), w: Math.min(im.w, short * 1.55), h: Math.min(im.h, short * 1.55) });
    }
    async function encode(rect) {
      return run(sample(im, rect, 224, 224, imageMean, imageStd), [1, 3, 224, 224]);
    }
    const feature = await encode(crop);
    if (patches.length > 1) {
      const more = await encode(patches[1]);
      for (let j = 0; j < feature.length; j++) feature[j] = 0.55 * feature[j] + 0.45 * more[j];
    }
    if (focus) {
      // A second, tighter view keeps neighbouring dishes at the edge of a
      // user-drawn rectangle from outweighing the selected centre.
      const middle = await encode({ ...crop, w: short * 0.68, h: short * 0.68 });
      for (let j = 0; j < feature.length; j++) feature[j] = 0.35 * feature[j] + 0.65 * middle[j];
    }
    const res = rank(feature, labels, vectors);
    const top = res[0],
      negative = res.find((x) => x.id.startsWith('!'));
    const reject = top.id.startsWith('!') || top.score < 0.219 || top.score < negative.score + 0.006;
    if (reject)
      return { picks: [], extras: [], reject: true, maybeLabel: ['!8', '!9'].includes(top.id), feature };
    const weak =
      top.score < 0.255 || top.score - negative.score < 0.024 || top.score - res[1].score < 0.007;
    // A distant runner-up is rarely useful to someone checking a dish name.
    let picks = res
      .filter(
        (x) =>
          !x.id.startsWith('!') && x.score >= top.score - 0.024 && x.score >= negative.score + 0.006,
      )
      .slice(0, 5)
      .map((x) => x.id);
    if (focus) {
      const ingredient = res.find((x) => /^[a-z]|^R0[1-7]$/.test(x.id));
      if (
        ingredient &&
        ingredient.score > negative.score + 0.025 &&
        ingredient.score > top.score - 0.052 &&
        !picks.includes(ingredient.id)
      ) {
        picks.splice(1, 0, ingredient.id);
      }
      return { picks, weak, extras: [] };
    }
    // When several foods look alike, give the person a few more close
    // matches to inspect. They never change the first pick or add portions.
    const alternatives = weak
      ? res
          .filter(
            (x) =>
              !x.id.startsWith('!') && x.score >= top.score - 0.015 && x.score >= negative.score + 0.006,
          )
          .slice(0, 12)
          .map((x) => x.id)
          .filter((id) => !picks.includes(id))
      : [];
    // A crop can contain another dish even if the centre is an easy match.
    // Distinct regions are opt-in suggestions, never silently summed.
    // The user's own menu is a useful tie-breaker for very close, low
    // confidence recipe matches. Never hide the original runner-up.
    if (weak && top.score < 0.32 && /^M/.test(top.id)) {
      const home = res.find((x) => /^[CBPFVRX]\d\d$/.test(x.id) && top.score - x.score < 0.005);
      if (home && picks.includes(home.id)) picks = [home.id, ...picks.filter((id) => id !== home.id)];
    }
    const regions = new Map(),
      globalScores = new Map(res.map((x) => [x.id, x.score])),
      ends = [];
    const wide = long / short >= 1.54;
    const side = short * (wide ? 0.87 : 0.59);
    report('checking');
    for (const [dx, dy] of wide
      ? im.w > im.h
        ? [
            [-1, 0],
            [1, 0],
          ]
        : [
            [0, -1],
            [0, 1],
          ]
      : [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
      const offsetX = Math.min(im.w * 0.26, (im.w - side) / 2),
        offsetY = Math.min(im.h * 0.26, (im.h - side) / 2);
      const rect = {
        cx: im.w / 2 + dx * offsetX,
        cy: im.h / 2 + dy * offsetY,
        w: side,
        h: side,
        angle: 0,
      };
      const list = rank(await encode(rect), labels, vectors);
      const consensus = (x) => x.score + 0.18 * globalScores.get(x.id);
      const simple = list
        .filter((x) => x.score >= list[0].score - 0.007 && /^[a-z]|^R0[1-7]$/.test(x.id))
        .sort((a, b) => consensus(b) - consensus(a))[0];
      const best = simple || list[0];
      if (list[0].id.startsWith('!') || best.score < 0.275) continue;
      const margin = best.score - list.find((x) => x.id.startsWith('!')).score;
      if (margin < 0.035) continue;
      const box = [(rect.cx - side / 2) / im.w, (rect.cy - side / 2) / im.h, side / im.w, side / im.h];
      if (wide) ends.push({ ...best, list, box });
      // In a close-up, a corner of a single dish rarely represents an
      // entire second main course. Offer only plausible components here.
      if (!wide && !/^[a-z]|^R0[1-7]$/.test(best.id)) continue;
      if (best.id === picks[0]) continue;
      const distinct = best.score - list.find((x) => x.id === top.id).score;
      const gain = best.score - globalScores.get(best.id);
      if (distinct < 0.026 || gain < 0.02) continue;
      if (best.score <= (regions.get(best.id)?.score ?? 0)) continue;
      regions.set(best.id, {
        id: best.id,
        score: best.score,
        box,
      });
    }
    if (
      ends.length === 2 &&
      ends.every((e, i) => e.score - e.list.find((x) => x.id === ends[1 - i].id).score > 0.035)
    ) {
      // Two distinct dishes on opposite sides of a photo. A centre crop
      // cuts across both, so prefer one observed side to a third guess.
      const [first, second] = ends.sort(
        (a, b) => b.score + globalScores.get(b.id) - a.score - globalScores.get(a.id),
      );
      const choices = [...new Set([first.id, ...picks, ...first.list.slice(0, 2).map((x) => x.id)])];
      picks = choices.filter((id) => id !== second.id && !id.startsWith('!')).slice(0, 5);
      const { id, box, score } = second;
      return { picks, weak: true, feature, spots: [{ id, box, score }], extras: [id], alternatives: [] };
    }
    const spots = [...regions.values()].sort((a, b) => b.score - a.score).slice(0, 3);
    return {
      picks,
      weak,
      alternatives,
      feature,
      spots,
      extras: spots.map((x) => x.id),
    };
  }

  // PP-OCR text detection produces a probability map, not bounding boxes.
  // Flood-fill text regions, measure baseline skew, then expand the shrunken mask.
  function boxesFromMask(map, W, H) {
    const seen = new Uint8Array(W * H),
      queue = new Int32Array(W * H);
    const boxes = [];
    for (let start = 0; start < map.length; start++) {
      if (seen[start] || map[start] < 0.28) continue;
      let n = 1,
        head = 0,
        minX = W,
        minY = H,
        maxX = 0,
        maxY = 0,
        sx = 0,
        sy = 0,
        sxx = 0,
        sxy = 0,
        syy = 0,
        total = 0;
      queue[0] = start;
      seen[start] = 1;
      while (head < n) {
        const k = queue[head++],
          x = k % W,
          y = (k / W) | 0;
        sx += x;
        sy += y;
        sxx += x * x;
        sxy += x * y;
        syy += y * y;
        total += map[k];
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        for (let yy = Math.max(0, y - 1); yy <= Math.min(H - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) {
            const j = yy * W + xx;
            if (!seen[j] && map[j] >= 0.28) {
              queue[n++] = j;
              seen[j] = 1;
            }
          }
        }
      }
      if (n < 10 || maxX - minX < 3 || maxY - minY < 2 || total / n < 0.45 || n > 0.24 * W * H) continue;
      const meanX = sx / n,
        meanY = sy / n;
      const xx = sxx / n - meanX * meanX,
        xy = sxy / n - meanX * meanY,
        yy = syy / n - meanY * meanY;
      let angle = 0.5 * Math.atan2(2 * xy, xx - yy);
      if (Math.abs(angle) > 35 * degrees || xx < yy * 1.7) angle = 0;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      let l = Infinity,
        r = -Infinity,
        t = Infinity,
        b = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = (queue[i] % W) - meanX,
          y = ((queue[i] / W) | 0) - meanY;
        const u = x * c + y * s,
          v = -x * s + y * c;
        l = Math.min(l, u);
        r = Math.max(r, u);
        t = Math.min(t, v);
        b = Math.max(b, v);
      }
      const rw = r - l + 1,
        rh = b - t + 1;
      if (rw < 4 || rh < 3 || rh > rw * 1.9 || rh > H * 0.4) continue;
      const pad = (0.74 * rw * rh) / (rw + rh) + 0.6;
      const x = meanX + ((r + l) * c - (b + t) * s) / 2 + 0.5,
        y = meanY + ((r + l) * s + (b + t) * c) / 2 + 0.5;
      boxes.push({ cx: x, cy: y, w: rw + pad * 2, h: rh + pad * 2, angle, score: total / n });
    }
    return boxes;
  }
  function decode(scores, index, steps, count, alphabet) {
    let prev = -1,
      text = '',
      conf = 0,
      n = 0;
    for (let t = 0; t < steps; t++) {
      let begin = (index * steps + t) * count,
        best = 0;
      for (let j = 1; j < count; j++) if (scores[begin + j] > scores[begin + best]) best = j;
      if (best !== 0 && best !== prev) {
        text += alphabet[best] || '';
        n++;
        conf += scores[begin + best];
      }
      prev = best;
    }
    return { text: text.trim(), conf: n ? conf / n : 0 };
  }
  function mergeRows(boxes) {
    const angles = boxes
      .filter((b) => b.w / b.h > 1.4)
      .map((b) => b.angle)
      .sort((a, b) => a - b);
    const slope = Math.tan(angles[Math.floor(angles.length / 2)] || 0);
    const rows = [];
    for (const box of boxes) box.y = box.cy - box.cx * slope;
    for (const box of boxes.sort((a, b) => a.y - b.y)) {
      const row = rows.find((x) => Math.abs(x.y - box.y) < 0.48 * Math.max(box.h, x.h));
      if (row) {
        row.y = (row.y * row.cells.length + box.y) / (row.cells.length + 1);
        row.cells.push(box);
      } else rows.push({ cells: [box], y: box.y, h: box.h });
    }
    return rows
      .map((row) =>
        row.cells
          .sort((a, b) => a.cx - b.cx)
          .map((b) => b.text)
          .join(' '),
      )
      .join('\n');
  }
  async function locate(im, detect, maxSide) {
    const scale = Math.min(2.5, maxSide / Math.max(im.w, im.h));
    const W = Math.max(32, Math.round((im.w * scale) / 32) * 32),
      H = Math.max(32, Math.round((im.h * scale) / 32) * 32);
    const det = await detect(sample(im, whole(im), W, H, detectMean, detectStd), [1, 3, H, W]);
    return boxesFromMask(det, W, H)
      .sort((a, b) => b.h * b.w * b.score - a.h * a.w * a.score)
      .slice(0, 110)
      .map((b) => ({
        ...b,
        cx: (b.cx * im.w) / W,
        cy: (b.cy * im.h) / H,
        w: (b.w * im.w) / W,
        h: (b.h * im.h) / H,
      }))
      .sort((a, b) => a.w / a.h - b.w / b.h);
  }
  async function readRows(im, boxes, recognizeLine, dict, report, flipped = false) {
    const read = [];
    for (let i = 0; i < boxes.length; i += 5) {
      const batch = boxes.slice(i, i + 5);
      const widths = batch.map((b) => clip(Math.round((48 * b.w) / b.h), 12, 1152));
      const maxWidth = Math.ceil(Math.max(80, ...widths) / 16) * 16;
      const stride = 3 * 48 * maxWidth,
        data = new Float32Array(batch.length * stride);
      batch.forEach((box, j) =>
        sample(
          im,
          flipped ? { ...box, angle: box.angle + Math.PI } : box,
          widths[j],
          48,
          center,
          center,
          data,
          maxWidth,
          j * stride,
        ),
      );
      const out = await recognizeLine(data, [batch.length, 3, 48, maxWidth]);
      const [batchN, steps, count] = out.dims;
      if (batchN !== batch.length || count !== dict.length) throw new Error('bad OCR dictionary');
      for (let j = 0; j < batch.length; j++) {
        const { text, conf } = decode(out.data, j, steps, count, dict);
        if (text && conf > 0.51) {
          const box = batch[j];
          read.push({
            ...box,
            cx: flipped ? im.w - box.cx : box.cx,
            cy: flipped ? im.h - box.cy : box.cy,
            text,
            conf,
          });
        }
      }
      report('reading', Math.min(i + batch.length, boxes.length), boxes.length);
    }
    return mergeRows(read);
  }
  // Reuse the same detector boxes for a 180° rotation. Only run a second
  // detection if neither direction contains a legible nutrition heading.
  function turnRight(im) {
    const { w, h, data } = im;
    const out = new Uint8ClampedArray(data.length);
    const src = new Uint32Array(data.buffer, data.byteOffset, w * h);
    const dst = new Uint32Array(out.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dst[x * h + h - 1 - y] = src[y * w + x];
    return { data: out, w: h, h: w };
  }
  function labelScore(text) {
    const t = text.normalize('NFKC').replace(/\s/g, '').toLowerCase();
    if (!/\d/.test(t)) return 0;
    const energy = /能量|热量|熱量|energy|calories/.test(t);
    const units = /\d(?:k[jｊ]|kca[l1]|千焦|千卡|大卡)/.test(t);
    const basis = /每(?:\d|份|包|瓶)|per(?:\d|serving|pack)|servingsize|100(?:克|毫升|g|ml)/.test(t);
    const nutrients = /营养|營養|蛋白质|蛋白質|脂肪|碳水|nutrition|protein|totalfat/.test(t);
    return (energy ? 4 : 0) + (units ? 4 : 0) + (basis ? 2 : 0) + Number(nutrients);
  }
  async function recognize(im, detect, recognizeLine, dict, report = () => {}, maxSide = 928) {
    if (isBlank(im)) return { text: '', rotation: 0 };
    let best = { text: '', rotation: 0 },
      bestScore = -1;
    for (const angle of [0, 90]) {
      if (angle) report('orienting');
      const picture = angle ? turnRight(im) : im;
      const boxes = await locate(picture, detect, maxSide);
      for (const flipped of [false, true]) {
        if (flipped && !boxes.length) continue;
        if (flipped) report('orienting');
        const text = await readRows(picture, boxes, recognizeLine, dict, report, flipped);
        const score = labelScore(text);
        if (score > bestScore) {
          bestScore = score;
          best = { text, rotation: angle + (flipped ? 180 : 0) };
        }
        if (bestScore >= 6) return best;
      }
      if (bestScore >= 4) break;
    }
    return best;
  }
  scope.VisionEngine = { classify, recognize, isBlank, decode, mergeRows, boxesFromMask };
  if (typeof module !== 'undefined') module.exports = scope.VisionEngine;
})(globalThis);

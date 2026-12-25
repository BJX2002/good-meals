/* Deterministic arithmetic shared by the scanner, diary editor and test suite. */
(function (global) {
  'use strict';
  const KJ_PER_KCAL = 4.184;
  const units = { g: '克', ml: '毫升', serving: '份', pack: '包' };
  const num = (x) =>
    !['string', 'number'].includes(typeof x) || !String(x).trim() || !Number.isFinite(+x) ? null : +x;
  const positive = (x) => num(x) !== null && +x > 0 && +x <= 100000;
  const round = (x) => Math.round(x * 100) / 100;
  const missing = (x) => x == null || x === '';
  const kcal = (amount, unit) =>
    !missing(amount) &&
    num(amount) >= 0 &&
    num(amount) !== null &&
    +amount <= 100000 &&
    ['kcal', 'kj'].includes(unit)
      ? +amount / (unit === 'kj' ? KJ_PER_KCAL : 1)
      : null;
  function compute(item) {
    const energy = kcal(item.energy, item.energyUnit);
    if (
      energy === null ||
      !positive(item.amount) ||
      !positive(item.base) ||
      !Object.prototype.hasOwnProperty.call(units, item.by) ||
      !Object.prototype.hasOwnProperty.call(units, item.unit)
    )
      return null;
    let multiplier = 1;
    if (item.by !== item.unit) {
      if (!positive(item.size) || !['g', 'ml'].includes(item.sizeUnit)) return null;
      if (['serving', 'pack'].includes(item.by) && item.unit === item.sizeUnit) multiplier = 1 / item.size;
      else if (
        item.by === item.sizeUnit &&
        item.unit === item.sizeKind &&
        ['serving', 'pack'].includes(item.unit)
      )
        multiplier = +item.size;
      else return null;
    }
    const result = (energy * item.amount * multiplier) / item.base;
    return Number.isFinite(result) && result <= 1000000 ? result : null;
  }
  function totals(items) {
    const values = items.map(compute);
    const missingCount = values.filter((x) => x === null).length;
    return {
      k: !values.length || missingCount ? null : values.reduce((s, x) => s + x, 0),
      missing: missingCount,
    };
  }

  // Keep row boundaries. A percentage in a different column and the general daily
  // reference intake in a footnote must never become the energy of the product.
  function clean(text) {
    return String(text || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\r]/g, '\n')
      .replace(/[|｜]/g, ' ')
      .replace(/(?:千|干|于|仟)\s*[焦蕉](?:耳)?/g, 'kj')
      .replace(/(?:[大千干仟])\s*[卡咔](?:路里)?|kilocalories?\b/g, 'kcal')
      .replace(/calories?\b/g, ' calories ')
      .replace(/s\s*e\s*r\s*v\s*i\s*n\s*g\s*s\s*i\s*z\s*e/g, 'serving size')
      .replace(/serving\s*size/g, 'serving size')
      .replace(/serving(s?)\s*per\s*(?:container|pack(?:age)?)/g, 'serving$1 per pack')
      .replace(/per\s*100\s*(?:grams?|grammes?)\b/g, 'per 100g')
      .replace(/(?:每|本)(?:包裝|包装)(?:所)?含(?:食用)?(?:分量|份量)?(?:數目|数目)?/g, 'per pack 含')
      .replace(/(每|per)[ \t]*(\d+(?:\.\d+)?)[ \t]*(?:公克|克)\s*\(\s*g\s*\)/g, '$1$2g')
      .replace(/k\s*c\s*[aа]\s*[li1|]/g, 'kcal')
      .replace(/k\s*[jｊ亅」\]]/g, 'kj')
      .replace(/毫\s*[升昇]|毫公升|m\s*[l1]/g, 'ml')
      .replace(/公?[ \t]*克/g, 'g')
      .replace(/(?:克|g)\s*\/\s*g/g, 'g')
      .replace(/(?:每|per)\s*[一1]?\s*(?:食用分量|食用份量|份量|份|servings?|portion)/g, ' per serving ')
      .replace(
        /(?:每|per)\s*(?:包裝|包装|一包|包|袋|罐|瓶|盒|pack(?:age|et)?|container|bottle|can)[ \t]*/g,
        ' per pack ',
      )
      .replace(/(?:每|per)\s*100\s*(?:公)?\s*毫/g, ' per 100ml')
      .replace(/(\d)[,，](?=\d{3}(?:\s|kj|kcal|$))/g, '$1')
      .replace(/(\d)[,，·。](?=\d)/g, '$1.')
      .replace(/(\d)[ \t]*\.[ \t]*(?=\d)/g, '$1.')
      .replace(/(\d)o(?=[\do\s]|g|ml|k)/g, (_, digit) => digit + '0')
      .replace(/1[0o][0o](?=\s*(?:g|ml))/g, '100')
      .replace(/([0-9])\s*(?:[x×✕*])\s*(?=\d)/g, '$1×')
      .replace(/([ \t])+/g, ' ')
      .trim();
  }
  const amountRe = /(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])/g;
  const baseRe = /(?:每|per|\/)\s*(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])|per\s+(serving|pack)\b/g;
  const namedEnergy = /能\s*[量童]|熱\s*量|热\s*量|energy|calories\b|卡路里/;
  const foot =
    /每[日天]|参考摄入|參考攝入|参考值为|參考值為|daily (?:diet|value|intake)|reference intake|based on|2000\s*(?:kcal|calories)|8400\s*kj|^calories from fat|^from fat|^来自脂肪/;
  function readSize(line, after = 0) {
    const tail = line.slice(after);
    const match = Array.from(tail.matchAll(amountRe)).find((m) => positive(m[1]));
    if (match && /\d×|×\s*\d/.test(tail)) return null;
    return match ? { size: +match[1], sizeUnit: match[2] } : null;
  }
  function basisFor(kind, amount, size) {
    return { by: kind, base: amount, unit: kind, ...(size || {}) };
  }
  // Only offer joint choices when serving or pack size independently verifies
  // the ratio. Text reading order can differ from the physical column order.
  function pairColumns(bases, energies, portion, net) {
    if (bases.length !== 2 || energies.length !== 2 || energies[0].energyUnit !== energies[1].energyUnit)
      return null;
    const sizes = bases.map((b) =>
      b.by === 'serving' ? portion : b.by === 'pack' ? net : { size: b.base, sizeUnit: b.by },
    );
    if (!sizes.every((s) => s && positive(s.size)) || sizes[0].sizeUnit !== sizes[1].sizeUnit) return null;
    const sorted = [0, 1].sort((i, j) => sizes[i].size - sizes[j].size);
    const ratio = sizes[sorted[0]].size / sizes[sorted[1]].size;
    const values = [...energies].sort((a, b) => a.energy - b.energy);
    if (ratio > 0.92 || values[0].energy === 0 || values[0].energy === values[1].energy) return null;
    const expected = values[1].energy * ratio;
    if (Math.abs(expected - values[0].energy) > Math.max(0.5, expected * 0.025)) return null;
    return bases.map((_, i) => values[sorted.indexOf(i)]);
  }
  function readLabel(raw) {
    const text = clean(raw);
    const lines = text
      .split(/\n+/)
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 150);
    const bases = [],
      energies = [];
    let portion = null,
      net = null,
      perPack = null,
      implicitServing = false;
    function addBase(b) {
      if (!bases.some((x) => x.by === b.by && x.base === b.base)) bases.push(b);
    }
    for (const s of lines) {
      if (foot.test(s)) continue;
      const sizeMark =
        /(?:serving size|size per serving|每份(?:含量|大小)?|食用分量|食用份量|一份(?![餐]))/.exec(s);
      const packMark =
        /(?:净含量|净重|淨重|淨含量|净容量|淨容量|net\s*(?:wt\.?|weight|contents?|vol\.?|volume))/.exec(s);
      if (sizeMark) {
        const size = readSize(s.split(/(?:每|per)\s*\d+/)[0], sizeMark.index + sizeMark[0].length);
        if (size && !portion) portion = size;
        implicitServing = true;
      }
      if (packMark) net = readSize(s, packMark.index + packMark[0].length) || net;
      const packs = s.match(
        /(\d+(?:\.\d+)?)\s*servings?\s+per\s+(?:pack|container)|per pack\s*(?:含有?|內含|内含|共|约|約|有|為|为)?\s*[:：]?\s*(\d+(?:\.\d+)?)\s*份|servings per (?:pack|container)[^\d]{0,35}(\d+(?:\.\d+)?)/,
      );
      if (packs && positive(packs.slice(1).find(Boolean))) {
        perPack = +packs.slice(1).find(Boolean);
        implicitServing = true;
      }
      const matches = Array.from(s.matchAll(baseRe));
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i],
          kind = m[3] || m[2];
        if (kind === 'pack' && packs) continue;
        if (
          kind === 'pack' &&
          /servings?\s*$/.test(s.slice(0, m.index)) &&
          !/per serving\s*$/.test(s.slice(0, m.index))
        )
          continue;
        const local = s.slice(m.index + m[0].length, matches[i + 1]?.index);
        if (kind === 'serving' || kind === 'pack') {
          const size = readSize(local);
          if (kind === 'serving' && size && !portion) portion = size;
          if (kind === 'pack' && size && !net) net = size;
          if (kind === 'serving' && /^(?:[：: ]*(?:size|大小))/.test(local)) {
            implicitServing = true;
            continue;
          }
          addBase(basisFor(kind, 1, size));
        } else if (positive(m[1])) addBase(basisFor(kind, +m[1]));
      }
      if (!bases.length && /^(?:100\s*(?:g|ml))\s*(?:\/?(?:nrv|%|营养素))?/.test(s)) {
        const size = readSize(s);
        if (size) addBase(basisFor(size.sizeUnit, size.size));
      }
    }
    const maybeSize = text.match(
      /(?:serving size|per serving|食用分量|食用份量)\s*[:(]?\s*(\d+(?:\.\d+)?)\s*(g|ml)/,
    );
    if (!portion && maybeSize) portion = { size: +maybeSize[1], sizeUnit: maybeSize[2] };
    if (!bases.length && implicitServing) addBase(basisFor('serving', 1, portion));
    const found = [];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i];
      if (foot.test(s)) continue;
      const title = namedEnergy.exec(s);
      let row = title && !/\d\s*calories\b/.test(s) ? s.slice(title.index) : s;
      row = row.split(/calories\s*from\s*fat|来自脂肪|來自脂肪/)[0];
      if (
        title &&
        !/\d/.test(row) &&
        i + 1 < lines.length &&
        !foot.test(lines[i + 1]) &&
        !/(?:protein|fat|carbo|蛋白质|蛋白質|脂肪)/.test(lines[i + 1])
      ) {
        row += ' ' + lines[i + 1];
      }
      if (i + 1 < lines.length && /\d\s*$/.test(row) && /^k(?:j|cal)\b/.test(lines[i + 1]))
        row += ' ' + lines[i + 1];
      if (title && /(?:protein|fat|carbo|蛋白质|蛋白質|脂肪)/.test(row))
        row = row.split(/protein|fat|carbo|蛋白质|蛋白質|脂肪/)[0];
      if (
        title &&
        /kj/.test(row) &&
        !/kcal/.test(row) &&
        /^\s*[(]?\d+(?:\.\d+)?\s*kcal/.test(lines[i + 1] || '')
      )
        row += ' ' + lines[i + 1];
      row = row.replace(/(\d)\s+(\d{3})(?=\s*k(?:j|cal))/g, '$1$2');
      let values = [];
      for (const m of row.matchAll(/(\d+(?:\.\d+)?)\s*(kj|kcal|calories\b)/g)) {
        if (/[\-−\d.]\s*$/.test(row.slice(0, m.index).trimEnd()) && !/\d\s+$/.test(row.slice(0, m.index)))
          continue;
        if (+m[1] <= 100000) values.push({ energy: +m[1], energyUnit: m[2] === 'kj' ? 'kj' : 'kcal' });
      }
      if (!values.length && /\bcalories\s*[:：]?\s*\d/.test(row)) {
        const m = row.match(/\bcalories\s*[:：]?\s*(\d+(?:\.\d+)?)\b(?!\s*%)/);
        if (m) {
          values.push({ energy: +m[1], energyUnit: 'kcal' });
          const second = row.slice(m.index + m[0].length).match(/^[ \t]+(\d+(?:\.\d+)?)\s*$/);
          if (second && bases.length > 1) values.push({ energy: +second[1], energyUnit: 'kcal' });
        }
      }
      if (!values.length && title) {
        const m = row.match(
          /(?:\(\s*|\/\s*|[:：]\s*|\s)(kcal|kj)\s*\)?\s*[:：]?\s*(\d+(?:\.\d+)?)(?![\d.]|\s*%)/,
        );
        if (m) values.push({ energy: +m[2], energyUnit: m[1] });
      }
      if (values.length) found.push({ values, weight: title ? 2 : 1 });
    }
    const priority = Math.max(0, ...found.map((x) => x.weight));
    for (const row of found.filter((x) => x.weight === priority)) {
      for (const v of row.values)
        if (!energies.some((x) => x.energyUnit === v.energyUnit && x.energy === v.energy)) energies.push(v);
    }
    const paired = energies.length === 2 && energies[0].energyUnit !== energies[1].energyUnit;
    if (paired && bases.length < 2) {
      const a = energies.find((x) => x.energyUnit === 'kj'),
        b = energies.find((x) => x.energyUnit === 'kcal');
      if (Math.abs(a.energy / KJ_PER_KCAL - b.energy) <= Math.max(2, b.energy * 0.04))
        energies.splice(0, 2, b);
    }
    if (!net && portion && perPack && positive(perPack))
      net = { size: round(portion.size * perPack), sizeUnit: portion.sizeUnit };
    // A pack weight can only be divided by a serving of the same dimension.
    if (!perPack && net && portion && net.sizeUnit === portion.sizeUnit && positive(net.size / portion.size))
      perPack = Number((net.size / portion.size).toFixed(6));
    const pairedChoices = pairColumns(bases, energies, portion, net);
    const ambiguous = energies.length > 1 || bases.length > 1;
    const by = bases.length === 1 ? bases[0].by : '';
    const size = by === 'serving' ? portion : by === 'pack' ? net : null;
    const first = energies.length === 1 ? energies[0] : { energy: '', energyUnit: 'kcal' };
    const item = {
      n: '',
      ...first,
      by,
      base: bases.length === 1 ? bases[0].base : '',
      amount: by === 'pack' || by === 'serving' ? 1 : '',
      unit: by,
      size: size?.size || '',
      sizeUnit: size?.sizeUnit || 'g',
      net,
      portion,
      perPack,
      origin: 'label',
    };
    return { item, bases, energies, ambiguous, pairedChoices };
  }
  const api = Object.freeze({ readLabel, compute, totals, kcal, num, positive, round, units, KJ_PER_KCAL });
  global.Nutrition = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);

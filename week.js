'use strict';
// A work week is indexed by its local Monday. Store IDs and settings, never
// people, calorie records, images, or copies of recipe text in a planner.
const lunchDayNames = ['周一', '周二', '周三', '周四', '周五'];
const lunchNights = ['周日', '周一', '周二', '周三', '周四'];
const lunchStaples = { rice: '米饭', wrap: '卷饼', other: '另备 / 不用' };
const lunchPresets = [
  [
    ['C11', 'B02', 'C10'],
    ['V04', 'V08'],
  ],
  [
    ['C02', 'P02', 'C14'],
    ['V10', 'V09'],
  ],
  [
    ['B01', 'C06', 'P06'],
    ['V07', 'V02'],
  ],
  [
    ['P01', 'B15', 'C05'],
    ['V04', 'V13', 'V10'],
  ],
  [
    ['B03', 'C07', 'C13'],
    ['V10', 'V01'],
  ],
  [
    ['C11', 'P07', 'B13'],
    ['V14', 'V07', 'V04'],
  ],
  [
    ['B02', 'C14'],
    ['V04', 'V09', 'V10'],
  ],
  [
    ['C02', 'F05', 'B10'],
    ['V01', 'V08', 'V04'],
  ],
];
// Only use a rice cooker with the relevant stew mode. The original recipe
// assignment for the single-meal planner is independent of these alternatives.
const lunchStews = {
  C11: [50, '黄焖鸡用焖炖程序，香菇和鸡块大小切匀。'],
  C02: [60, '按煮炖程序做卤鸡腿，按说明书控制汤汁和装量。'],
  B02: [110, '用炖煮程序做番茄牛肋条，按实际软烂程度延长时间。'],
  B01: [110, '牛肋条先炖，白萝卜后加。按说明书选择炖煮程序。'],
  P01: [90, '只炖卤肉浇头，米饭留到前一晚。'],
  B03: [105, '按炖煮程序把牛肉炖软，最后按说明书处理咖喱块。'],
  C05: [50, '鸡肉和蔬菜用炖煮程序，最后按说明书处理咖喱块。'],
};
const lunchSpecial = {
  P02: ['rice', '泰式打抛肉末', '周末只做打抛肉末，米饭另算。'],
  P01: ['rice', '台式卤肉浇头', '周末只炖卤肉，米饭另算。'],
  B07: ['rice', '日式肥牛浇头', '先做肥牛浇头，米饭另算。'],
  C06: ['wrap', '鸡胸肉卷饼馅', '周末只做鸡肉馅，饼皮分开放，吃前再卷。'],
  F11: ['other', '番茄金枪鱼意面', '已经有意面，不用另配米饭。'],
};
const lunchDate = (date) => new Date(date + 'T12:00:00Z');
function lunchShift(date, delta) {
  const d = lunchDate(date);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
function lunchMonday(date = today()) {
  return lunchShift(date, -((lunchDate(date).getUTCDay() + 6) % 7));
}
function lunchStart(date = today()) {
  const mon = lunchMonday(date),
    next = lunchShift(mon, 7);
  const preferred = db.lunchSelected;
  if (
    date < lunchShift(mon, 5) &&
    db.lunchWeeks?.[mon] &&
    !(preferred === next && db.lunchWeeks?.[next])
  )
    return mon;
  return next;
}
function lunchMD(date) {
  return Number(date.slice(5, 7)) + '月' + Number(date.slice(8, 10)) + '日';
}
const lunchCopy = (v) => JSON.parse(JSON.stringify(v));
const lunchValidTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function lunchRole(d) {
  if (!d) return '';
  return prepMethod(d)?.role || (d.c === 5 ? 'rice' : d.c === 4 ? 'veg' : 'main');
}
function lunchBox(main, side) {
  return {
    dishes: side && !lunchSpecial[main] ? [main, side] : [main],
    staple: lunchSpecial[main]?.[0] || 'rice',
  };
}
// Prefer a new combination, then a different side from yesterday, then the
// least used side. A standalone meal (e.g. a wrap) doesn't consume a side.
function lunchRotation(mains, sides, counts = []) {
  const seen = new Set(),
    frequency = new Map();
  let last = '';
  if (!mains.length) return [];
  return lunchDayNames.map((_, index) => {
    const main = mains[index % mains.length];
    const rank = (id) =>
      (seen.has(main + '|' + id) ? 100 : 0) + (last === id ? 10 : 0) + (frequency.get(id) || 0);
    const side = lunchSpecial[main] ? '' : [...sides].sort((a, b) => rank(a) - rank(b))[0];
    if (side) {
      seen.add(main + '|' + side);
      frequency.set(side, (frequency.get(side) || 0) + 1);
    }
    last = side || '';
    const count = counts[index] === 3 ? 3 : 2;
    return { count, boxes: Array.from({ length: count }, () => lunchBox(main, side)) };
  });
}
function lunchNew(n = 0, counts) {
  const [mains, sides] = lunchPresets[n] || lunchPresets[0];
  return {
    preset: n,
    days: lunchRotation(mains, sides, counts),
    riceJob: 'auto',
    settings: {},
    serial: false,
    start: '',
    done: {},
    packed: [],
    nights: [],
  };
}
function lunchCleanBox(box, fallback) {
  if (!Array.isArray(box?.dishes)) return lunchCopy(fallback);
  // A removed custom dish stays visibly missing instead of changing the meal.
  const dishes = [
    ...new Set(
      box.dishes.filter((id) => typeof id === 'string' && /^(?:[CBPFVRX]\d\d|U\d+(?:x\d+)?)$/.test(id)),
    ),
  ].slice(0, 3);
  if (!dishes.length) return lunchCopy(fallback);
  const staple = Object.prototype.hasOwnProperty.call(lunchStaples, box.staple) ? box.staple : 'rice';
  return { dishes, staple };
}
function lunchResize(day, count) {
  if (count !== 2 && count !== 3) return;
  day.count = count;
  if (count === 3 && !day.boxes[2]) day.boxes[2] = lunchCopy(day.boxes[0]);
}
function lunchState(monday) {
  const saved = db.lunchWeeks?.[monday];
  if (!saved || !Array.isArray(saved.days)) return lunchNew();
  const n = Number.isInteger(saved.preset) && lunchPresets[saved.preset] ? saved.preset : 0;
  const p = lunchNew(n);
  p.days = p.days.map((base, i) => {
    const day = saved.days[i],
      count = day?.count === 3 ? 3 : 2;
    const boxes = Array.from({ length: day?.boxes?.length === 3 ? 3 : count }, (_, j) =>
      lunchCleanBox(day?.boxes?.[j], base.boxes[0]),
    );
    return { count, boxes };
  });
  p.serial = saved.serial === true;
  p.riceJob = saved.riceJob === 'off' || lunchStews[saved.riceJob] ? saved.riceJob : 'auto';
  p.start = lunchValidTime(saved.start) ? saved.start : '';
  for (const [key, v] of Object.entries(saved.settings || {})) {
    if (!/^(air|rice|hob)-[A-Z]\d+(x\d+)?$/.test(key)) continue;
    if (Number.isInteger(v?.cap) && v.cap > 0 && v.cap <= 15 && validPrepMinutes(v.minutes))
      p.settings[key] = { cap: v.cap, minutes: v.minutes };
  }
  for (const [id, stamp] of Object.entries(saved.done || {}))
    if (get(id) && typeof stamp === 'string') p.done[id] = stamp;
  p.packed = lunchDayNames.map((_, i) => saved.packed?.[i] || '');
  p.nights = lunchDayNames.map((_, i) => saved.nights?.[i] || '');
  return p;
}
function lunchGroups(day) {
  const groups = [];
  for (const [i, box] of day.boxes.slice(0, day.count).entries()) {
    const key = JSON.stringify(box);
    let entry = groups.find((g) => g.key === key);
    if (!entry) groups.push((entry = { key, box, nums: [] }));
    entry.nums.push(i + 1);
  }
  return groups;
}
function lunchFromPrevious(monday) {
  const previous = lunchShift(monday, -7);
  if (db.lunchWeeks?.[monday] || !db.lunchWeeks?.[previous]) return null;
  const p = lunchState(previous);
  p.done = {};
  p.packed = [];
  p.nights = [];
  return p;
}
function lunchNames(box) {
  return box.dishes.map((id) => get(id)?.n || '菜已移除，请换菜').join(' + ');
}
function lunchPackedKey(day) {
  return JSON.stringify(day.boxes.slice(0, day.count));
}
function lunchAll(p) {
  const dishes = new Map(),
    totals = { rice: 0, wrap: 0, other: 0, boxes: 0 };
  const days = p.days.map((day, i) => {
    const counts = { rice: 0, wrap: 0, other: 0 };
    for (const b of day.boxes.slice(0, day.count)) {
      counts[b.staple]++;
      totals[b.staple]++;
      totals.boxes++;
      for (const id of b.dishes) {
        if (!dishes.has(id)) dishes.set(id, { id, d: get(id), count: 0, days: Array(5).fill(0) });
        const entry = dishes.get(id);
        entry.count++;
        entry.days[i]++;
      }
    }
    return counts;
  });
  return { days, totals, list: [...dishes.values()] };
}
function lunchRiceDish(p, list = lunchAll(p).list) {
  if (p.riceJob === 'off') return '';
  const compatible = list.filter((x) => x.d && lunchStews[x.id]);
  if (compatible.some((x) => x.id === p.riceJob)) return p.riceJob;
  return compatible[0]?.id || '';
}
function lunchMethod(d, riceId) {
  if (!d) return null;
  if (d.id === riceId && lunchStews[d.id]) {
    return { station: 'rice', minutes: lunchStews[d.id][0], method: '焖炖', tip: lunchStews[d.id][1] };
  }
  const m = prepMethod(d);
  if (!m) return null;
  return { ...m, tip: lunchSpecial[d.id]?.[2] || m.tip };
}
function lunchJobName(d) {
  return lunchSpecial[d.id]?.[1] || d.n;
}
function lunchJobKey(id, station) {
  return station + '-' + id;
}
function lunchJobStamp(j) {
  return [j.station, j.count, j.cap, j.minutes].join('/');
}
function lunchCook(p, summary = lunchAll(p)) {
  const selected = lunchRiceDish(p, summary.list);
  const queues = { rice: [], air: [], hob: [] },
    missing = [];
  for (const x of summary.list) {
    const m = lunchMethod(x.d, selected);
    if (!m) {
      missing.push(x);
      continue;
    }
    const key = lunchJobKey(x.id, m.station),
      s = p.settings[key];
    const cap = s?.cap || { rice: 4, air: 3, hob: 5 }[m.station];
    const minutes = s?.minutes || m.minutes;
    const loads = Math.ceil(x.count / cap);
    const split = Array.from({ length: loads }, (_, i) => Math.min(cap, x.count - i * cap));
    const job = { ...x, ...m, cap, loads, split, minutes, duration: minutes * loads, key };
    queues[m.station].push(job);
  }
  // Keep one dish's trays together. Leave 5 min at a change of dish and at
  // least 3 min between starts on separate appliances for a single cook.
  for (const key of stationIds) queues[key].sort((a, b) => b.duration - a.duration);
  const free = { rice: 0, hob: 0, air: 0 },
    jobs = [];
  let total = 0,
    available = 0;
  while (stationIds.some((k) => queues[k].length)) {
    const key = stationIds
      .filter((k) => queues[k].length)
      .sort((a, b) => free[a] - free[b] || queues[b][0].duration - queues[a][0].duration)[0];
    const j = queues[key].shift();
    j.start = Math.max(free[key], available, p.serial ? total : 0);
    j.finish = j.start + j.duration;
    free[key] = j.finish + 5;
    available = j.start + 3;
    total = Math.max(total, j.finish);
    jobs.push(j);
  }
  return { jobs, total, missing, selected, batches: jobs.reduce((n, j) => n + j.loads, 0) };
}
function lunchWhen(p, t) {
  if (!p.start) return t ? '第 ' + t + ' 分钟' : '先开工';
  const [h, m] = p.start.split(':').map(Number),
    minutes = h * 60 + m + t;
  const padded = (n) => String(n).padStart(2, '0');
  const day = Math.floor(minutes / 1440);
  return (
    (day === 0 ? '' : day === 1 ? '次日 ' : '第 ' + (day + 1) + ' 天 ') +
    padded(Math.floor(minutes / 60) % 24) +
    ':' +
    padded(minutes % 60)
  );
}
function lunchDuration(m) {
  return (m >= 60 ? Math.floor(m / 60) + ' 小时' : '') + (m % 60 ? ' ' + (m % 60) + ' 分钟' : '');
}
function lunchPrune(p) {
  const cooking = lunchCook(p);
  p.done = Object.fromEntries(
    cooking.jobs.filter((j) => p.done[j.id] === lunchJobStamp(j)).map((j) => [j.id, p.done[j.id]]),
  );
  for (const prop of ['packed', 'nights'])
    p[prop] = p.days.map((d, i) => (p[prop][i] === lunchPackedKey(d) ? p[prop][i] : ''));
  return p;
}
function lunchSave(monday, p) {
  const last = db.lunchSelected,
    old = db.lunchWeeks;
  db.lunchWeeks = { ...old, [monday]: lunchPrune(p) };
  db.lunchSelected = monday;
  if (persist()) return true;
  db.lunchWeeks = old;
  db.lunchSelected = last;
  return false;
}
function lunchStapleText(counts) {
  return [
    counts.rice ? '米饭 ' + counts.rice + ' 份' : '',
    counts.wrap ? '饼皮 ' + counts.wrap + ' 张' : '',
    counts.other ? '另备 / 不用 ' + counts.other + ' 份' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
function lunchPlainText(monday, p) {
  return [
    lunchMD(monday) + ' – ' + lunchMD(lunchShift(monday, 4)) + ' 午餐 🍱',
    ...p.days.map(
      (day, i) =>
        lunchDayNames[i] +
        ' ' +
        lunchGroups(day)
          .map((g) => lunchNames(g.box) + '（' + lunchStaples[g.box.staple] + '）× ' + g.nums.length)
          .join('、'),
    ),
  ].join('\n');
}
function lunchWishText() {
  return [
    '这周想吃 🍚',
    ...Object.keys(db.basket)
      .map(get)
      .filter(Boolean)
      .map((d) => d.n),
  ].join('\n');
}
function lunchFilter(role, term = '', station = '') {
  const normalize = (s) =>
    foodNameKey(String(s || ''))
      .replace(/打[拋泡]/g, '打抛')
      .replace(/西兰/g, '西蓝');
  const query = normalize(term);
  return all().filter((d) => {
    const what = lunchRole(d),
      m = prepMethod(d);
    if (what === 'rice' || (role && what !== role)) return false;
    if (station && m?.station !== station && !(station === 'rice' && lunchStews[d.id])) return false;
    return (
      !query ||
      [d.n, d.a, d.id, lunchSpecial[d.id]?.[1], m?.method].some((t) => normalize(t).includes(query))
    );
  });
}

'use strict';
// One independent key per Monday. Guest orders never modify the cook's plans
// or diary. Previously undated dishes are assigned only on explicit selection.
const orderKeyPrefix = 'goodmeals-guest-v1:';
const orderKinds = ['全部', '鸡肉', '牛肉', '猪肉', '海鲜'];
const orderSlots = { main: '主菜', side: '配菜', staple: '主食' };
const orderCopies = new Map();
let orderMonday = '',
  orderDraft = null;
const orderMonDefault = (date = today()) => lunchShift(lunchMonday(date), 7);
function orderFirstMonday() {
  // Remember the week when this tab reloads. A fresh #order link is always
  // a clean pointer to the upcoming week, not to someone else's choices.
  try {
    const date = history.state?.orderMonday;
    if (typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) && lunchMonday(date) === date)
      return date;
  } catch {}
  return orderMonDefault();
}
function orderShortDate(date) {
  return Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10));
}
const orderQuantity = (n) => (Number.isInteger(n) && n >= 1 && n <= 9 ? n : 1);
const orderKindValid = (kind) => Number.isInteger(kind) && kind >= 0 && kind < orderKinds.length;
// An empty day is persistent. Changing filters, reopening the tab or selecting
// every visible suggestion must not put a deleted lunch back into the order.
function orderEmpty() {
  return { picked: false, qty: 1, main: '', side: '', staple: '', small: false, custom: '', memo: '' };
}
function orderHasDish(d) {
  return !!(d.main || d.side || d.staple || d.custom?.trim());
}
function orderDefaultMeal(main, side) {
  const special = lunchSpecial[main];
  const staple = special && special[0] !== 'rice' ? '' : 'R01';
  return { ...orderEmpty(), main, side: special ? '' : side, staple };
}
function orderSuggestions(kind, turn) {
  // A filter changes suggestions, never an already selected day's order.
  const [mains, sides] = lunchPresets[turn % lunchPresets.length];
  const normal = lunchRotation(mains, sides);
  if (!kind) return normal.map((day) => orderDefaultMeal(...day.boxes[0].dishes));
  const pool = base.filter((d) => d.c === kind - 1 && lunchRole(d) === 'main');
  const veg = base.filter((d) => lunchRole(d) === 'veg' && d.c === 4 && d.f >= 4);
  const used = new Set();
  return lunchDayNames.map((_, i) => {
    const main = pool[(turn * 3 + i) % pool.length];
    if (lunchSpecial[main.id]) return orderDefaultMeal(main.id, '');
    // Respect the menu's suggested pairings and avoid serving the main's
    // named vegetable twice (e.g. broccoli shrimp with more broccoli).
    const offset = (turn * 2 + i * 3 + kind) % veg.length;
    const repeats = main.n.match(/西蓝花|四季豆|杏鲍菇|番茄|南瓜|香菇|胡萝卜|毛豆|木耳|藕/g) || [];
    const candidates = veg
      .slice(offset)
      .concat(veg.slice(0, offset))
      .filter((d) => !used.has(d.id) && !repeats.some((v) => d.n.includes(v)));
    const pairings = main.a.split('、');
    const side =
      candidates.find((d) => pairings.some((v) => d.n.includes(v))) || candidates[0] || veg[offset];
    used.add(side.id);
    return orderDefaultMeal(main.id, side.id);
  });
}
function orderNew(blank = false) {
  return {
    version: 2,
    kind: 0,
    turn: 0,
    days: blank ? lunchDayNames.map(() => orderEmpty()) : orderSuggestions(0, 0),
    nick: '',
    note: '',
  };
}
function orderSuggested(day) {
  return !day.picked && orderHasDish(day);
}
function orderSuggest(plan, kind, turn, includeBlank = false) {
  if (!orderKindValid(kind) || plan.days.every((d) => d.picked)) return false;
  plan.kind = kind;
  plan.turn = turn;
  const next = orderSuggestions(kind, turn);
  plan.days = plan.days.map((old, i) =>
    old.picked || (!includeBlank && !orderHasDish(old)) ? old : next[i],
  );
  return true;
}
function orderCheckAll(plan, picked) {
  if (!picked) {
    Object.assign(plan, orderNew(true));
    return;
  }
  for (const day of plan.days) if (orderSuggested(day)) day.picked = true;
}
function orderSetDay(plan, index, meal) {
  plan.days[index] = meal ? { ...meal, picked: true } : orderEmpty();
  if (!meal && !plan.days.some((d) => d.picked)) plan.note = '';
}
function orderPlaceDish(day, id) {
  const dish = get(id),
    slot = orderSlot(dish);
  if (!slot) return;
  const meal =
    day.picked && !day.custom
      ? { ...day }
      : { ...orderEmpty(), memo: day.picked ? day.memo : '', qty: day.picked ? day.qty : 1 };
  if (meal[slot] === id) meal.qty = Math.min(meal.qty + 1, 9);
  else if (slot === 'main') orderMainChange(meal, id, '');
  else {
    meal[slot] = id;
    if (slot === 'staple') meal.small = false;
  }
  return meal;
}
function orderMainChange(meal, id, fallback) {
  if (meal.main === id) return;
  meal.custom = '';
  const wasSpecial = !!lunchSpecial[meal.main];
  meal.main = id;
  if (lunchSpecial[id]) {
    const next = orderDefaultMeal(id, '');
    meal.side = '';
    meal.staple = next.staple;
    meal.small = false;
  } else if (wasSpecial) {
    if (!meal.side && fallback) meal.side = fallback;
    if (!meal.staple) meal.staple = 'R01';
    meal.small = false;
  }
}
function orderSlot(d) {
  const role = lunchRole(d);
  return role === 'rice' ? 'staple' : role === 'veg' ? 'side' : role === 'main' ? 'main' : '';
}
function orderOptions(slot, kind = 0, query = '', favs = false) {
  const norm = (t) =>
    foodNameKey(String(t || ''))
      .replace(/打[拋泡]/g, '打抛')
      .replace(/西兰/g, '西蓝');
  const term = norm(query);
  const rating = (d) => (db.basket[d.id] ? 8 : 0) + (db.fav.includes(d.id) ? 4 : 0);
  return all()
    .filter(
      (d) =>
        orderSlot(d) === slot &&
        (!favs || db.fav.includes(d.id)) &&
        (slot !== 'main' || !kind || d.c === kind - 1) &&
        (!term || [d.n, d.id, lunchSpecial[d.id]?.[1]].some((v) => norm(v).includes(term))),
    )
    .sort((a, b) => rating(b) - rating(a));
}
function orderOneLine(value, n) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').slice(0, n)
    : '';
}
function orderClean(data) {
  if (!data || !Array.isArray(data.days) || data.days.length !== 5) throw Error('week');
  const turn = Number.isInteger(data.turn) && data.turn >= 0 && data.turn < 100000 ? data.turn : 0;
  const kind = orderKindValid(data.kind) ? data.kind : 0;
  const legacy = data.version !== 2;
  const original = legacy ? orderSuggestions(kind, turn) : null;
  const days = data.days.map((d, index) => {
    if (!d) throw Error('meal');
    for (const id of [d.main, d.side, d.staple]) {
      if (typeof id !== 'string' || (id !== '' && !/^(?:[CBPFVRX]\d\d|U\d+(?:x\d+)?)$/.test(id)))
        throw Error('dish');
    }
    // v9 used to leave the cancelled dish and its quantity in unpicked rows.
    // Carry over the choices that were saved, not cancelled edits.
    if (d.picked !== true) {
      if (legacy)
        return d.qty === 1 &&
          !d.small &&
          Object.keys(orderSlots).every((k) => d[k] === original[index][k])
          ? original[index]
          : orderEmpty();
      if (!d.main) return orderEmpty();
      return { ...orderEmpty(), main: d.main, side: d.side, staple: d.staple };
    }
    const custom = orderOneLine(d.custom, 80).trim();
    if (!custom && !d.main && !d.side && !d.staple) throw Error('empty');
    return {
      picked: true,
      qty: orderQuantity(d.qty),
      main: custom ? '' : d.main,
      side: custom ? '' : d.side,
      staple: custom ? '' : d.staple,
      small: !custom && d.small === true && d.staple === 'R01',
      custom,
      memo: orderOneLine(d.memo, 100).trim(),
    };
  });
  return {
    version: 2,
    kind,
    turn,
    days,
    nick: orderOneLine(data.nick, 24),
    note: orderOneLine(data.note, 180),
  };
}
function orderGet(mon = orderMonday) {
  if (orderCopies.has(mon)) return orderCopies.get(mon);
  const state = { raw: null, plan: orderNew(), issue: '', conflict: false };
  try {
    state.raw = localStorage.getItem(orderKeyPrefix + mon);
    if (state.raw !== null) state.plan = orderClean(JSON.parse(state.raw));
  } catch {
    state.issue = '本机点菜单暂时读不到，当前改动只保留在这个页面。';
    state.readOnly = true;
  }
  orderCopies.set(mon, state);
  return state;
}
function orderSave(plan, mon = orderMonday) {
  const state = orderGet(mon);
  state.plan = plan;
  if (state.readOnly || state.conflict) return false;
  const key = orderKeyPrefix + mon;
  try {
    if (localStorage.getItem(key) !== state.raw) {
      state.conflict = true;
      state.issue = '另一个页面改了这周的点单。这一页的选择仍可复制，刷新后才能读取新版。';
      return false;
    }
    const raw = JSON.stringify(plan);
    localStorage.setItem(key, raw);
    state.raw = raw;
    state.issue = '';
    return true;
  } catch {
    state.issue = '这次点单仅保留在当前页面，请先复制再离开。';
    return false;
  }
}
function orderStorageChanged(key) {
  const mon = key.slice(orderKeyPrefix.length);
  if (!orderCopies.has(mon)) return;
  const state = orderCopies.get(mon);
  if (state.issue) return;
  const shown = mon === orderMonday && page === 2;
  const preview = shown && $('modal')?.open && $('ordText');
  orderCopies.delete(mon);
  if (shown) renderOrderWeek();
  if (preview) {
    // A preview is a snapshot, never let a deleted item remain exportable.
    const summary = orderSummary(orderGet().plan);
    if (!summary.qty || summary.missing.length) {
      closePop();
      msg('另一页更新了周单，请重新核对。');
      return;
    }
    orderReview();
    if ($('orderStatus')) $('orderStatus').textContent = '另一页更新了周单，请核对上面的新内容。';
  } else if ($('modal')?.open && orderDraft?.mon === mon && $('orderStatus')) {
    $('orderStatus').textContent = '另一页更新了周单。保存前会核对这一天。';
  }
}
function orderIsValid(day) {
  return (
    orderHasDish(day) &&
    ['main', 'side', 'staple'].every((slot) => !day[slot] || orderSlot(get(day[slot])) === slot)
  );
}
function orderRefreshFromDisk(mon = orderMonday) {
  const state = orderCopies.get(mon);
  if (!state || state.issue) return;
  try {
    if (localStorage.getItem(orderKeyPrefix + mon) !== state.raw)
      orderStorageChanged(orderKeyPrefix + mon);
  } catch {}
}
function orderTitle(id) {
  return get(id)?.n || '菜已移除，请重新选';
}
function orderStaple(meal) {
  if (meal.staple === 'R01') return meal.small ? '少饭' : '白米饭';
  if (meal.staple) return orderTitle(meal.staple);
  if (meal.main === 'C06') return '自带饼皮';
  if (meal.main === 'F11') return '自带意面';
  return '不加主食';
}
function orderDescription(meal) {
  if (meal.custom) return meal.custom;
  const parts = [meal.main, meal.side].filter(Boolean).map(orderTitle);
  if (meal.staple || (meal.main && !['F11', 'C06'].includes(meal.main))) parts.push(orderStaple(meal));
  return parts.join(' + ');
}
function orderSummary(plan) {
  const picked = [],
    counts = new Map(),
    missing = [];
  let qty = 0;
  for (const [i, m] of plan.days.entries()) {
    if (!m.picked) continue;
    picked.push(i);
    qty += m.qty;
    if (!orderIsValid(m)) missing.push(i);
    for (const id of [m.main, m.side, m.staple]) {
      if (id) counts.set(id, (counts.get(id) || 0) + m.qty);
    }
  }
  return { picked, qty, counts, missing };
}
function orderText(mon, plan) {
  const { picked, qty, missing } = orderSummary(plan);
  if (!qty || missing.length) return '';
  const nick = orderOneLine(plan.nick, 24).trim(),
    note = orderOneLine(plan.note, 180).trim();
  const date = lunchMD(mon) + ' – ' + lunchMD(lunchShift(mon, 4));
  const lines = [
    (nick ? nick + '的' : '我的') + '午餐单 🍱',
    date + ' · ' + picked.length + ' 天 · 共 ' + qty + ' 份',
  ];
  for (const [i, day] of plan.days.entries()) {
    const memo = orderOneLine(day.memo, 100).trim();
    const detail = day.picked
      ? orderOneLine(orderDescription(day), 340).trim() +
        ' × ' +
        day.qty +
        (memo ? '（' + memo + '）' : '')
      : '未点';
    lines.push(lunchDayNames[i] + ' ' + lunchMD(lunchShift(mon, i)) + '　' + detail);
  }
  if (note) lines.push('备注　' + note);
  return lines.join('\n');
}

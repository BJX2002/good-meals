'use strict';
// History is a view of the diary, never a second copy of its private notes.
// Only food explicitly saved as 常吃 has an independent lifetime.
const mealClone = (items) => JSON.parse(JSON.stringify(items));
const foodNameKey = (s) =>
  String(s || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replaceAll('西兰', '西蓝')
    .replaceAll('飯', '饭')
    .replaceAll('腦', '脑')
    .replace(/\s+/g, '');
function asFood(source) {
  const items = source.items?.length
    ? source.items
    : [{ ...freeItem(source.n || ''), amount: source.qty || 1, energy: source.unit ?? '' }];
  const n = source.dishTitle || items.map((it) => it.n).join('、');
  return {
    n,
    scan: source.scan === 'label' ? 'label' : 'plate',
    items,
    dishTitle: source.dishTitle || '',
    photo: source.photo,
  };
}
function shelfKey(food) {
  const first = food.items[0];
  // Two package sizes of the same product must not be interchangeable.
  const parts = [food.scan, foodNameKey(food.n)];
  if (food.scan === 'label') {
    const size = packDetail(first);
    parts.push(size, first.by, +first.base, first.energyUnit, String(first.energy));
    if (first.by === 'serving') parts.push(String(first.size || ''), first.sizeUnit);
  } else if (food.items.length > 1 || food.dishTitle) {
    parts.push(...food.items.map((it) => foodNameKey(it.n)).sort());
  }
  return JSON.stringify(parts);
}
function foodShelf() {
  const map = new Map();
  for (const saved of db.savedFoods) {
    if (!saved?.items?.length) continue;
    const f = asFood(saved);
    map.set(shelfKey(f), { ...f, savedId: saved.id, plateLook: saved.plateLook, times: 0 });
  }
  const history = [...db.logs].sort((a, b) => String(b.day).localeCompare(String(a.day)) || b.id - a.id);
  for (const log of history) {
    if (!log?.items?.length && !log?.n) continue;
    const food = asFood(log);
    const key = shelfKey(food);
    if (!map.has(key)) map.set(key, { ...food, times: 0 });
    const row = map.get(key);
    row.times++;
    if (!row.last) row.last = log.day;
    if (!row.savedId && !row.photo && food.photo) row.photo = food.photo;
  }
  return [...map.values()];
}
function packageBase(it) {
  if (it.by === 'pack') return 1;
  const value = it.by === 'serving' ? it.perPack : it.net?.sizeUnit === it.by ? it.net?.size : null;
  return Nutrition.positive(value) ? +value : null;
}
function packCount(it) {
  const base = packageBase(it);
  if (!base || !Nutrition.positive(it.amount)) return null;
  let n = +it.amount;
  if (it.by !== it.unit) {
    if (it.sizeUnit !== it.unit || !Nutrition.positive(it.size)) return null;
    n /= it.size;
  }
  return n / base;
}
function packWord(it) {
  return it.by === 'ml' || (['serving', 'pack'].includes(it.by) && it.sizeUnit === 'ml') ? '瓶' : '包';
}
function packDetail(it) {
  const size = it.by === 'pack' ? it.size : packageBase(it);
  const unit = it.by === 'pack' ? it.sizeUnit : it.by;
  return Nutrition.positive(size)
    ? '每' + packWord(it) + ' ' + Nutrition.round(size) + ' ' + Nutrition.units[unit]
    : '';
}
function portionText(it) {
  const qty = Nutrition.round(it.amount) + ' ' + (Nutrition.units[it.unit] || '');
  if (it.origin !== 'label')
    return it.unit === 'serving' && Nutrition.positive(it.gramsPerServing)
      ? qty + ' · ' + Nutrition.round(it.gramsPerServing * it.amount) + ' 克'
      : qty;
  const tag = packWord(it),
    count = packCount(it);
  if (!count || count < 0.005) return qty;
  const label = count === 0.5 ? '半' + tag : count === 1 ? '一' + tag : Nutrition.round(count) + ' ' + tag;
  if (it.unit === 'pack')
    return Nutrition.positive(it.size)
      ? label + ' · ' + Nutrition.round(it.size * it.amount) + ' ' + Nutrition.units[it.sizeUnit]
      : label;
  return qty + ' · ' + label;
}
function matchFood(row, word) {
  const key = foodNameKey(word);
  return (
    !key ||
    [row.n, ...row.items.flatMap((it) => [it.n, MealLibrary[it.id]?.a])].some((text) =>
      foodNameKey(text).includes(key),
    )
  );
}
function clearUnusedPhoto(id) {
  if (!id || db.logs.some((x) => x.photo === id) || db.savedFoods.some((x) => x.photo === id)) return;
  photoStore('delete', id).catch(() => warn('无法清理缩略图缓存，请检查浏览器的存储权限。'));
}
function nextRecordId(list) {
  let id = Date.now();
  while (list.some((x) => x.id === id)) id++;
  return id;
}
function saveToShelf(record, id) {
  const before = db.savedFoods;
  const entry = asFood(record);
  const key = shelfKey(entry);
  if (before.some((x) => x.id !== id && shelfKey(x) === key))
    return '已经存过这款食物了。可以在「我的食物」里编辑常吃，或换个名字再存。';
  entry.id = id || nextRecordId(before);
  entry.items = mealClone(entry.items);
  if (record.plateLook) entry.plateLook = record.plateLook;
  db.savedFoods = [entry, ...before.filter((x) => x.id !== id)];
  if (!persist()) {
    db.savedFoods = before;
    return '没能保存到常吃。请检查浏览器存储空间，或刷新后再试。';
  }
  return '';
}
function removeSaved() {
  const id = draft?.sourceFood?.savedId;
  const before = db.savedFoods,
    saved = before.find((x) => x.id === id);
  if (
    !saved ||
    draft.saving ||
    !confirm('从常吃移除「' + saved.n + '」？已有日记不会改变，吃过的食物仍可在全部里找到。')
  )
    return;
  db.savedFoods = before.filter((x) => x.id !== id);
  if (!persist()) {
    db.savedFoods = before;
    return showScanIssue('移除失败，请检查浏览器存储权限，或刷新后再试。');
  }
  clearUnusedPhoto(saved.photo);
  closeScan();
  render();
  msg('已从常吃移除');
}
let shelfFilter = 'all',
  shelfQuery = '',
  shelfRows = [],
  shelfLimit = 24;
function resetShelf() {
  shelfFilter = 'all';
  shelfQuery = '';
  shelfLimit = 24;
}
function openShelf(mode) {
  if (draft) closeScan();
  go(4);
  if (mode && shelfRows.some((f) => f.scan === mode)) setShelfFilter(mode);
}
function shelfLink(mode) {
  const list = foodShelf();
  const n = list.filter((x) => !mode || x.scan === mode).length;
  const sub = mode
    ? n
      ? '选上次的，改份量就好'
      : '饭菜和零食都可以重复记'
    : n
      ? '再吃一次，直接改份量'
      : '记过的饭菜和零食会出现在这里';
  return `<button class="shelf-link" onclick="openShelf('${mode || ''}')">
    ${icon('shelf')}<b>我的食物</b><span>${sub}</span>${icon('next')}</button>`;
}
function renderShelf() {
  shelfRows = foodShelf();
  $('content').innerHTML = `<section class="my-foods">
    <div class="shelf-path"><button class="link" onclick="go(3)">${icon('prev')}我的日记</button>${eyeButton()}</div>
    <div class="shelf-top"><div><h2>我的食物<small>${shelfRows.length} 种</small></h2>
      <p>记过的都会留在这里，还可以单独存为常吃。</p></div>
      <div class="shelf-actions"><button class="dark" onclick="openScan('plate')">${icon('camera')}拍饭菜</button><button class="sun" onclick="openScan('label')">${icon('scan')}扫营养表</button></div>
    </div>
    <div class="shelf-controls"><div class="searchbox">${icon('search')}<input id="shelfQuery" type="search" aria-label="搜索我的食物" maxlength="90" value="${esc(shelfQuery)}" placeholder="搜豆腐脑、饼干、酸奶…" oninput="shelfQuery=this.value;shelfLimit=24;showShelfRows()"></div>
    <div class="shelf-tabs" role="group" aria-label="食物筛选" id="shelfTabs"></div></div>
    <div id="shelfResults"></div>
    <div class="muted private">${icon('lock')}仅保存在这台设备的当前浏览器。清除网站数据会移除日记和常吃食物。</div>
  </section>`;
  setShelfFilter(shelfFilter);
}
function setShelfFilter(mode) {
  shelfFilter = mode;
  shelfLimit = 24;
  $('shelfTabs').innerHTML = [
    ['all', '全部'],
    ['saved', '常吃'],
    ['plate', '饭菜'],
    ['label', '零食饮料'],
  ]
    .map(
      ([key, title]) =>
        `<button aria-pressed="${shelfFilter === key}" class="${shelfFilter === key ? 'on' : ''}" onclick="setShelfFilter('${key}')">${title}</button>`,
    )
    .join('');
  showShelfRows();
}
function showShelfRows() {
  const matches = shelfRows
    .map((f, i) => ({ f, i }))
    .filter(
      ({ f }) =>
        (shelfFilter === 'all' || (shelfFilter === 'saved' ? !!f.savedId : shelfFilter === f.scan)) &&
        matchFood(f, shelfQuery),
    );
  const empty = !shelfRows.length
    ? '先记下一样喜欢的食物'
    : shelfQuery
      ? '没有找到这款食物'
      : shelfFilter === 'saved'
        ? '还没有常吃的食物'
        : '这个分类还没有记录';
  const hint = !shelfRows.length
    ? '拍餐盘或扫包装。核对后记到日记，也可以只存到常吃。'
    : shelfFilter === 'saved' && !shelfQuery
      ? '在「全部」里选一款食物，点「存为常吃」就能留下来。'
      : '试试其他名字，或回到全部看看。';
  $('shelfResults').innerHTML = matches.length
    ? `<div class="shelf-grid">${matches
        .slice(0, shelfLimit)
        .map(({ f, i }) => foodCard(f, i))
        .join('')}</div>
    ${matches.length > shelfLimit ? '<button class="on shelf-more" onclick="shelfLimit+=24;showShelfRows()">查看更多</button>' : ''}`
    : `<div class="empty shelf-empty"><img src="bowl.svg" width="62" alt=""><h3>${empty}</h3><p>${hint}</p>
    ${shelfRows.length ? '<button class="on" onclick="resetShelf();renderShelf()">查看全部</button>' : `<button class="on" onclick="openScan('plate');manualScan()">${icon('pen')}手动选食物</button>`}</div>`;
  showThumbnails();
}
function foodCard(f, i) {
  const first = f.items[0],
    label = f.scan === 'label',
    k = Nutrition.totals(f.items).k;
  const summary =
    f.items.length === 1
      ? [f.dishTitle && f.n !== first.n ? first.n : '', portionText(first), label ? packDetail(first) : '']
          .filter(Boolean)
          .join(' · ')
      : f.items.map(itemText).join('、');
  return `<article class="box shelf-card">
    <div class="shelf-info">${f.photo ? `<button class="thumb" aria-label="查看${esc(f.n)}的照片" data-photo="${esc(f.photo)}">${icon('image')}</button>` : `<span class="thumb shelf-placeholder ${label ? 'snack' : ''}">${icon(label ? 'scan' : 'food')}</span>`}
      <div class="shelf-caption"><small>${f.savedId ? '常吃 · ' : ''}${label ? '零食饮料' : '饭菜'}${f.times ? ' · 记过 ' + f.times + ' 次' : ''}</small>
        <h3>${esc(f.n)}</h3><p>${esc(summary)}${db.show ? ` <span class="shelf-energy">${shownEnergy(k)}</span>` : ''}</p>
      </div>
    </div>
    <div class="shelf-buttons"><button class="link" onclick="pickShelf(${i},true)">${icon(f.savedId ? 'pen' : 'bookmark')}${f.savedId ? '编辑常吃' : '存为常吃'}</button>
    <button class="on" onclick="pickShelf(${i})">${icon('plus')}${f.times ? '再记一次' : '记一餐'}</button></div>
  </article>`;
}
function pickShelf(index, saveOnly = false) {
  const source = shelfRows[index];
  if (!source) return;
  openScan(source.scan, null, source, saveOnly);
}
function addShelfSelection(row, saveOnly) {
  draft.stage = 'review';
  draft.items = mealClone(row.items);
  draft.dishTitle = row.dishTitle || '';
  draft.fromShelf = true;
  draft.shelfOnly = !!saveOnly;
  draft.keep = !!(saveOnly && row.photo);
  if (saveOnly) {
    draft.sourceFood = row;
    draft.look = row.plateLook || '';
    draft.remember = !!draft.look;
  }
}
let pastChoices = [];
function pastFoodChips(value) {
  const seen = new Set();
  pastChoices = [];
  for (const row of (draft.historyChoices ||= foodShelf())) {
    if (row.scan !== 'plate') continue;
    for (const item of row.items) {
      const key = foodNameKey(item.n);
      if (seen.has(key) || !matchFood({ n: row.items.length === 1 ? row.n : item.n, items: [item] }, value))
        continue;
      seen.add(key);
      pastChoices.push(item);
      if (pastChoices.length >= 4) break;
    }
    if (pastChoices.length >= 4) break;
  }
  return pastChoices.length
    ? `<span>吃过的</span>${pastChoices.map((it, i) => `<button class="chip familiar" onclick="chooseFood(null,mealClone(pastChoices[${i}]))">${esc(it.n)}</button>`).join('')}<i class="shelf-divider"></i>`
    : '';
}

// A shared energy value is never sufficient proof of identity. Offer a choice
// only for matching bases and non-conflicting weights, never write on our own.
function matchingSnacks(it, rows) {
  if (!it.by || !Nutrition.positive(it.base) || !Nutrition.positive(it.energy)) return [];
  return rows
    .filter((row) => {
      if (row.scan !== 'label' || !row.n || row.n === '包装食品') return false;
      const old = row.items[0];
      if (
        it.by !== old.by ||
        +it.base !== +old.base ||
        it.energyUnit !== old.energyUnit ||
        +it.energy !== +old.energy
      )
        return false;
      if (
        it.net?.size &&
        old.net?.size &&
        (it.net.sizeUnit !== old.net.sizeUnit || +it.net.size !== +old.net.size)
      )
        return false;
      if (it.size && old.size && (it.sizeUnit !== old.sizeUnit || +it.size !== +old.size)) return false;
      if (it.perPack && old.perPack && +it.perPack !== +old.perPack) return false;
      return true;
    })
    .slice(0, 3);
}
function snackMatches(it) {
  if (!draft.raw || draft.log || draft.fromShelf || it.n.trim()) return '';
  draft.labelChoices = matchingSnacks(it, (draft.historyChoices ||= foodShelf()));
  if (!draft.labelChoices.length) return '';
  return `<aside class="snack-matches" id="snackMatches">
    <b>标示数值相同，是之前吃的这款吗？</b>
    <div class="option-set">${draft.labelChoices.map((row, i) => `<button class="chip" onclick="restoreSnack(${i})">${esc([row.n, packDetail(row.items[0])].filter(Boolean).join(' · '))}</button>`).join('')}</div>
    <small>点选带入名称和缺少的规格，请核对包装。</small></aside>`;
}
function restoreSnack(i) {
  const row = draft.labelChoices?.[i],
    it = draft.items[0];
  if (!row || !matchingSnacks(it, [row]).length || it.n.trim()) return;
  const previous = mealClone(row.items[0]);
  it.n = row.n;
  if (!it.net && previous.net) it.net = previous.net;
  if (!it.perPack && previous.perPack) it.perPack = previous.perPack;
  if (!it.size && previous.size) {
    it.size = previous.size;
    it.sizeUnit = previous.sizeUnit;
  }
  draft.invalidPack = '';
  renderScan();
  $('snackName')?.scrollIntoView({ block: 'nearest' });
}

'use strict';
const libraryEntries = Object.entries(MealLibrary);
const byName = new Map(libraryEntries.map(([id, f]) => [f.n, id]));
// Preserve multiword names as a whole. In particular, a block of tofu is not tofu pudding.
const tofuNames = new Map([
  ['tofu', 'tofu'],
  ['板豆腐块', 'tofu'],
  ['豆腐块', 'tofu'],
]);
const douhuaStyles = new Map([
  ['原味', 'M263'],
  ['咸', 'M264'],
  ['咸味', 'M264'],
  ['鹹', 'M264'],
  ['鹹味', 'M264'],
  ['红卤', 'M264'],
  ['甜', 'M265'],
  ['甜味', 'M265'],
  ['辣', 'M266'],
  ['麻辣', 'M266'],
]);
function specificTofu(name) {
  if (tofuNames.has(name)) return tofuNames.get(name);
  const dish = name.replace(/[()·]/g, '');
  const found = dish.match(/^(.*?)(?:豆腐脑|豆腐花|豆花)(.*)$/);
  if (found && !(found[1] && found[2])) return douhuaStyles.get(found[1] || found[2]);
}
let normalizedFoodIndex;
function findFoodAlias(normalized) {
  // Built on first use, after foods.js has loaded. The first match wins for a shared alias.
  if (!normalizedFoodIndex) {
    normalizedFoodIndex = new Map();
    for (const [id, food] of libraryEntries) {
      const aliases = (food.a || '').replace('tofu pudding', 'tofupudding').replace('tau fu fa', 'taufufa');
      for (const word of [food.n, ...aliases.split(' ')]) {
        const key = foodNameKey(word);
        if (key && !normalizedFoodIndex.has(key)) normalizedFoodIndex.set(key, id);
      }
    }
  }
  return normalizedFoodIndex.get(normalized);
}
function foodLookup(text) {
  const name = text.trim();
  if (!name) return null;
  const normalized = foodNameKey(name);
  const id =
    byName.get(name) ||
    (name === '照烧鸡排' ? 'C01' : null) ||
    specificTofu(normalized) ||
    findFoodAlias(normalized);
  return id ? { id, ...MealLibrary[id] } : null;
}
function foodOptions() {
  const names = new Set([...all().map((d) => d.n), ...byName.keys()]);
  return `<datalist id="foodNames">${[...names].map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;
}
function reference(n) {
  const id = all().find((d) => d.n === n)?.id,
    item = foodLookup(n);
  if (id && db.energy[id] != null) return { k: db.energy[id], hint: '使用你保存的每份热量' };
  if (item)
    return { k: Nutrition.round((item.k * item.g) / 100), hint: '参考每份 ' + item.g + ' 克，可按做法修改' };
  return { k: '', hint: '' };
}
function manualName() {
  if (!$('kcal')) return;
  const entry = reference(val('food'));
  $('kcal').value = entry.k;
  $('kcalHint').textContent = entry.hint;
  calc();
}
function record(id = '', logId) {
  const x = db.logs.find((l) => l.id === logId) || {},
    n = x.n || get(id)?.n || '',
    ref = reference(n);
  const unit = logId ? (x.unit ?? '') : ref.k;
  pop(
    logId ? '编辑这一餐' : '手动记一餐',
    `
    <form id="mealForm" onsubmit="event.preventDefault();saveMeal(${Number(logId) || 0})">
    ${whenFields(x)}
    <label for="food">吃了什么</label><input id="food" list="foodNames" maxlength="120" required placeholder="选个菜名，或直接输入" value="${esc(n)}" oninput="manualName()">
    ${foodOptions()}
    <label for="qty">份数</label><input type="number" id="qty" step="any" min="0.001" max="10000" required value="${esc(x.qty || 1)}" inputmode="decimal" oninput="calc()">
    <div id="manualEnergy">${
      db.show
        ? `<label for="kcal">每份千卡 <small>选填</small></label>
      <input type="number" min="0" max="100000" step="any" id="kcal" inputmode="decimal" value="${esc(unit)}" oninput="$('kcalHint').textContent='';calc()">
      <div><small id="kcalHint">${logId ? '' : ref.hint}</small></div><strong id="estimate"></strong>
      <details><summary>用食材计算每份热量</summary>
      <p class="muted">按食物库或包装填写，生熟重量要一致。可以把油和酱料也算进去。</p>
      <div id="ingredients"></div>
      <button type="button" class="link" onclick="ingredient()">${icon('plus')}添加食材</button>
      <label for="portions">这锅分几份</label><input type="number" step="any" id="portions" value="1" min="0.01" max="10000" inputmode="decimal">
      <button type="button" class="on" onclick="useCalc()">计算并填入</button></details>`
        : '<p class="muted">已隐藏热量。可在「我的日记」中开启。</p>'
    }</div>
    <label for="memo">随手记</label><textarea id="memo" maxlength="1600" placeholder="今天这道菜怎么样？">${esc(x.note)}</textarea>
    <div id="manualError" role="alert" class="warn"></div>
    <div class="row"><button class="dark">保存记录</button>${logId ? `<button class="warn" type="button" onclick="removeLog(${Number(logId)})">删除</button>` : ''}</div>
    <p class="muted">只保存在此浏览器，不会出现在点菜单中。</p></form>`,
  );
  if (db.show) {
    ingredient();
    calc();
  }
}
function ingredient() {
  $('ingredients').insertAdjacentHTML(
    'beforeend',
    `<div class="sub ingredient"><input aria-label="食材名" list="foodNames" placeholder="食材" oninput="this.parentNode.children[2].value=foodLookup(this.value)?.k??''"><input aria-label="克数" type="number" min="0" step="any" placeholder="克数" inputmode="decimal"><input aria-label="每百克千卡" type="number" min="0" step="any" placeholder="千卡/100g" inputmode="decimal"><button class="icon-btn" aria-label="移除食材" type="button" onclick="this.parentNode.remove()">${icon('close')}</button></div>`,
  );
}
function useCalc() {
  const rows = [...$('ingredients').children];
  let s = 0;
  if (!rows.length || !Nutrition.positive(val('portions'))) return alert('请填写食材和份数');
  for (const row of rows) {
    const [, g, k] = row.children;
    if (!Nutrition.positive(g.value) || Nutrition.kcal(k.value, 'kcal') == null)
      return alert('每行都需要克数和每百克热量');
    s += (g.value * k.value) / 100;
  }
  $('kcal').value = Nutrition.round(s / val('portions'));
  $('kcalHint').textContent = '按上面的食材和份数计算';
  calc();
}
function calc() {
  if ($('estimate'))
    $('estimate').textContent =
      val('kcal') && Nutrition.positive(val('qty'))
        ? '本次约 ' + Math.round(val('kcal') * val('qty')) + ' 千卡'
        : '未估算';
}
function saveMeal(logId) {
  const n = val('food'),
    qty = +val('qty'),
    old = db.logs.find((x) => x.id === logId),
    id = all().find((x) => x.n === n)?.id;
  if (!n) {
    $('manualError').textContent = '请填写食物名称。';
    return;
  }
  const unit = db.show ? (val('kcal') === '' ? null : +val('kcal')) : old?.n === n ? old.unit : null;
  const original = db.energy[id];
  if (id && unit != null && db.show && unit !== reference(n).k) db.energy[id] = unit;
  if (
    !saveLog({
      day: val('when'),
      n,
      qty,
      meal: val('meal'),
      note: val('memo'),
      unit,
      k: unit == null ? null : qty * unit,
      id: logId || Date.now(),
    })
  ) {
    if (id) db.energy[id] = original;
    $('manualError').textContent = '保存失败，请检查浏览器存储或刷新后重试。';
    return;
  }
  closePop();
  go(3);
  msg('已记到我的日记');
}

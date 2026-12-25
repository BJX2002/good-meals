'use strict';
// Only an explicit opt-in on a saved diary entry keeps this compact local descriptor.
// No image, mask, EXIF, filename or map of the picture is stored in the descriptor.
const PlateRecall = (() => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function signature(vector) {
    if (!vector || vector.length !== 512) return '';
    let s = '';
    for (const v of vector) {
      if (!Number.isFinite(v)) return '';
      s += alphabet[32 + Math.max(-31, Math.min(31, Math.round(v * 144)))];
    }
    return s;
  }
  function similarity(a, b) {
    if (!a || !b || a.length !== 512 || b.length !== 512) return -1;
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = 0; i < a.length; i++) {
      const x = alphabet.indexOf(a[i]) - 32,
        y = alphabet.indexOf(b[i]) - 32;
      if (x < -31 || y < -31) return -1;
      ab += x * y;
      aa += x * x;
      bb += y * y;
    }
    return aa * bb ? ab / Math.sqrt(aa * bb) : -1;
  }
  function find(sig, logs) {
    if (!sig) return null;
    let best = null,
      score = 0.88;
    for (const log of logs) {
      if (log.scan !== 'plate' || !log.items?.length || typeof log.plateLook !== 'string') continue;
      const s = similarity(sig, log.plateLook);
      if (s > score) {
        score = s;
        best = log;
      }
    }
    return best;
  }
  return { signature, similarity, find };
})();
function rememberPanel() {
  const d = draft;
  if (d.mode !== 'plate' || !(d.look || d.dishTitle) || !d.items.length) return '';
  return `<div class="remember-dish">
    ${d.look ? `<label class="check-line"><input type="checkbox" id="rememberPlate" ${d.remember ? 'checked' : ''} onchange="draft.remember=this.checked;$('memoryHint').hidden=!this.checked;$('dishTitle').hidden=!this.checked&&!draft.dishTitle">下次拍到时，提示我用这次的记录</label>` : ''}
    <input id="dishTitle" type="text" aria-label="给这道菜起名" maxlength="50" placeholder="可以起个名字，比如我家的咖喱饭" value="${esc(d.dishTitle)}" ${d.remember || d.dishTitle ? '' : 'hidden'} oninput="draft.dishTitle=this.value">
    <small id="memoryHint" ${d.remember ? '' : 'hidden'}>照片特征只留在本机。取消勾选后保存，或删除这条日记，即可移除。</small>
  </div>`;
}
function matchPanel() {
  const previous = draft.similar;
  if (!previous || draft.log || draft.recalled) return '';
  return `<aside class="recognition-match">
    <span>和上次拍的很像</span><b>${esc(previous.dishTitle || previous.n)}</b>
    <small>${esc(previous.items.map(itemText).join(' · '))}</small>
    <button class="dark" onclick="restorePlate()">用上次的食物和份量</button></aside>`;
}
function restorePlate() {
  if (!draft?.similar) return;
  draft.items = JSON.parse(JSON.stringify(draft.similar.items));
  draft.dishTitle = draft.similar.dishTitle || '';
  draft.picks = [];
  draft.extras = [];
  draft.recalled = true;
  draft.search = false;
  draft.openIndex = -1;
  draft.more = null;
  draft.issue = '已带入上次的食物和份量，按今天实际吃的量调整。';
  renderScan();
}
// "Recognise another" is transactional. Cancelling, a failed crop or a duplicate
// suggestion never discards the quantities already checked on the main photo.
function startExtra() {
  draft.adding = true;
  draft.tile = null;
  draft.stage = 'crop';
  draft.search = false;
  draft.more = null;
  renderScan();
}
function stopExtra() {
  if (!draft) return;
  if (inference?.active) endEngine();
  draft.token++;
  draft.adding = false;
  draft.tile = null;
  draft.more = null;
  draft.stage = 'review';
  renderScan();
}
async function scanExtra(tile) {
  const d = draft,
    token = ++d.token;
  d.stage = 'working';
  d.tile = tile;
  renderScan();
  let choices = [],
    message = '';
  try {
    const result = await analyzePhoto(
      tile,
      'plate',
      (...args) => {
        if (d === draft && d.token === token) updateProgress(...args);
      },
      true,
    );
    if (d !== draft || d.token !== token) return;
    const existing = new Set(d.items.map((it) => it.n));
    choices = result.picks.filter((id) => MealLibrary[id] && !existing.has(MealLibrary[id].n));
    if (!choices.length)
      message = result.picks.length
        ? '这道菜可能已经有了，请核对份量。'
        : '这块没认清，可以重框，或手动选食物。';
  } catch {
    if (d !== draft || d.token !== token) return;
    message = '未完成识别，原来的食物还在。可以重新框选。';
  }
  d.adding = false;
  d.stage = 'review';
  d.more = { choices, message };
  renderScan();
  $('cropChoice')?.scrollIntoView({ block: 'nearest' });
}
function extraResult() {
  const more = draft.more;
  if (!more) return '';
  const part = existingPart(more.choices);
  return `<section id="cropChoice" class="recognition-match" aria-live="polite">
    <div class="choice-heading"><div id="choicePreview"></div>
    <b>${esc(more.message || '框里是哪道菜？点一下加入')}</b>
    <button aria-label="取消加菜" class="icon-btn" onclick="stopExtra()">${icon('close')}</button></div>
    ${part ? `<div class="included"><small>${esc(draft.items[part.index].n)}的参考配方已含${esc(MealLibrary[part.id].n)}。如果是同一份，可以拆开改量。</small><button class="on" onclick="changePart(${part.index},'${part.id}')">拆开调整</button></div>` : ''}
    <div class="option-set">${more.choices.map((id) => chip(id, 'acceptExtra', '＋ ')).join('')}</div>
    <div class="row"><button class="link" onclick="startExtra()">重新框选</button><button class="link" onclick="manualExtra()">手动选食物</button></div>
    </section>`;
}
function manualExtra() {
  draft.more = null;
  draft.tile = null;
  openFoodSearch(-1);
}
function existingPart(choices) {
  for (const id of choices) {
    const food = MealLibrary[id];
    const part = Object.entries(food.recipe || {}).find(([, g]) => g >= food.g * 0.7)?.[0] || id;
    const index = draft.items.findIndex(
      (it) =>
        it.origin === 'recipe' &&
        MealLibrary[it.id]?.recipe?.[part] &&
        Object.keys(MealLibrary[it.id].recipe).length > 1,
    );
    if (index >= 0) return { index, id: part };
  }
  return null;
}
function changePart(index, id) {
  draft.more = null;
  draft.tile = null;
  expandRecipe(index);
  const pos = draft.items.findIndex((it, i) => i >= index && it.id === id);
  if (pos >= 0) $('amount' + pos)?.scrollIntoView({ block: 'center' });
}
function acceptExtra(id) {
  if (!draft?.more?.choices.includes(id)) return;
  draft.more = null;
  draft.tile = null;
  appendItem(id);
  $('amount' + (draft.items.length - 1))?.scrollIntoView({ block: 'nearest' });
}
function spotChips(ids) {
  if (!ids.length || draft.more) return '';
  return `<section class="other-plates"><b>还有这些吗？</b><small>点一下加入，记得核对份量</small>
    <div class="option-set">${ids.map((id) => `<button class="chip food-spot" onclick="appendItem('${id}')"><span data-spot="${id}"></span>＋ ${esc(MealLibrary[id].n)}</button>`).join('')}</div>
  </section>`;
}
function showPhotoHints() {
  if ($('choicePreview') && draft.tile) $('choicePreview').append(canvasPhoto(draft.tile, 128));
  if (!draft.photo || !draft.spots?.length) return;
  const { width: w, height: h } = draft.photo;
  for (const node of $('scanDialog').querySelectorAll('[data-spot]')) {
    const rect = draft.spots.find((s) => s.id === node.dataset.spot)?.box;
    if (!rect) continue;
    node.append(canvasPhoto(draft.photo, 100, 0, [rect[0] * w, rect[1] * h, rect[2] * w, rect[3] * h]));
  }
}

function markPortions(i, item) {
  const portion = item.by === 'g' ? MealLibrary[item.id]?.g || 100 : 1;
  const row = $('amount' + i)?.closest?.('.amount-row');
  row?.querySelectorAll('.portion-options button').forEach((button, index) => {
    button.setAttribute(
      'aria-pressed',
      String(Math.abs(item.amount - portion * [1 / 3, 0.5, 1, 2][index]) < 0.005),
    );
  });
}

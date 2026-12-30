'use strict';
// This URL is set at build time after the operator has configured the service.
// Users cannot override it from a link, imported menu or local storage.
const recognitionURL = "https://good-meals-vision-bjx2002.netlify.app/api/recognize";
function hasVisionService() {
  return Boolean(recognitionURL && !window.OfflineData);
}
function canUseVision(d = draft) {
  return hasVisionService() && !!d?.photo && !d.log && !d.fromShelf && !d.shelfOnly && !d.adding && !d.saving;
}
function visionPrivacy() {
  return hasVisionService()
    ? '拍照和选图默认优先用智谱，预览后点「确认发送这张」才会将压缩图经 Netlify 发给国内智谱开放平台。模型繁忙、超时或没读清时自动用同一张图在本机识别，不会自动重发。选「仅用本机」可直接在设备上处理。停止等待无法撤回已发送的照片。不会附上日记、备注或其他照片。'
    : '照片不会上传。';
}
function clearVision(d = draft) {
  if (!d) return;
  const old = d.vision;
  d.vision = null;
  old?.controller?.abort();
}

function visionFood(n) {
  const ref = foodLookup(n);
  const singles = db.savedFoods.filter((f) => f.scan === 'plate' && f.items?.length === 1);
  const saved =
    singles.find((f) => foodNameKey(f.items[0].n) === foodNameKey(n)) ||
    (ref && singles.find((f) => f.items[0].id === ref.id));
  const item = saved ? mealClone(saved.items)[0] : ref ? libraryItem(ref.id) : freeItem(n);
  const exact = draft.items.some(
    (i) => (i.id && i.id === item.id) || foodNameKey(i.n) === foodNameKey(item.n),
  );
  const part = item.id && MealLibrary[item.id] && existingPart([item.id]);
  const badge = exact ? '已选' : part ? '配方已含' : saved ? '常吃' : ref ? '' : '新食物';
  return { item, badge, saved: !!saved, newFood: !saved && !ref };
}
function visionChoice(n, i) {
  const { item, badge } = visionFood(n);
  const different = foodNameKey(n) !== foodNameKey(item.n);
  return `<div class="vision-choice">
    <button class="on" type="button" ${badge === '已选' ? 'disabled' : ''} onclick="adoptFood(${i})">${esc(n)}${badge ? '<small>' + badge + '</small>' : ''}${different ? '<small class="vision-match">匹配到 ' + esc(item.n) + '</small>' : ''}</button>
    ${draft.items.length && badge !== '已选' ? `<button type="button" class="icon-btn" aria-label="另加${esc(n)}" onclick="adoptFood(${i},true)">${icon('plus')}</button>` : ''}</div>`;
}
function visionAlternatives() {
  if (draft?.vision?.phase !== 'used' || !draft.vision.names) return;
  draft.vision.phase = 'done';
  renderScan();
}

function preferVision(enabled) {
  if (!hasVisionService() || draft?.stage !== 'input') return;
  draft.visionFirst = !!enabled;
  renderScan();
  $('methodSwitch')?.focus();
}
function visionPreference() {
  if (!hasVisionService() || draft.log || draft.fromShelf || draft.shelfOnly) return '';
  const active = draft.visionFirst;
  return `<div class="vision-first">${icon(active ? 'scan' : 'lock')}<span><b>${active ? '智谱优先' : '仅用本机'}</b><small>${active ? '繁忙时自动切换到本机识别' : '这次拍照不会上传'}</small></span>
    <button type="button" id="methodSwitch" onclick="preferVision(${!active})">${active ? '仅用本机' : '智谱优先'}</button></div>`;
}
function fallbackMessage() {
  if (!draft?.fallbackNote || draft.adding) return '';
  return `<div class="vision-fallback" role="status">${icon('scan')}<span>${esc(draft.fallbackNote)}</span></div>`;
}
function visionPreview() {
  const busy = draft.vision?.phase === 'busy';
  return `<div class="vision-preview">
    <button type="button" id="previewFrame" aria-label="放大照片" onclick="viewPhoto(draft.photo.toDataURL('image/jpeg',.94))"><span>${icon('expand')}</span></button>
    <div class="vision-consent" aria-live="polite">
      ${
        busy
          ? `<strong role="status">智谱正在看图…</strong><progress aria-label="等待智谱识别"></progress><p>智谱忙时会自动切换到本机识别，无需重拍。</p>`
          : `<strong>用智谱识别这张${draft.mode === 'label' ? '营养表' : '饭菜照片'}？</strong><p>只把这张压缩图经 Netlify 发给国内智谱，不附带日记或备注。请避开人脸和个人信息。</p>`
      }
      <div class="vision-confirm">
        ${busy ? '' : '<button type="button" class="dark" onclick="sendVision()">确认发送这张</button>'}
        <button type="button" class="on" onclick="useLocalPhoto()">${busy ? '改用本机识别' : '仅用本机识别'}</button>
      </div>
      <button type="button" class="link" onclick="backToInput()">${busy ? '停止等待' : '换照片'}</button>
    </div></div>`;
}
function useLocalPhoto(message = '') {
  if (!canUseVision() || draft.stage !== 'preview' || draft.vision?.source !== draft.photo) return;
  return beginAnalysis(draft.photo, true, message);
}
function localAlternative() {
  if (!canUseVision() || !draft.skippedLocal || ['busy', 'used'].includes(draft.vision?.phase)) return '';
  const css = draft.vision?.phase === 'failed' ? 'on' : 'link';
  return `<button type="button" class="${css} vision-local" onclick="reanalyze('retry')">改用本机识别</button>`;
}
function visionPanel() {
  if (!canUseVision()) return '';
  const v = draft.vision;
  const label = draft.mode === 'label';
  if (!v)
    return `<button class="vision-start" type="button" onclick="askVision()">${icon('scan')}${draft.skippedLocal ? '用智谱识别' : label ? '用智谱再读一次' : '用智谱再认一次'}<small>可选</small></button>`;
  const close = `<button type="button" class="link" onclick="dismissVision()">${v.phase === 'busy' ? '停止等待' : v.phase === 'confirm' ? '取消' : '收起'}</button>`;
  let body = '';
  if (v.phase === 'confirm')
    body = `<strong>用智谱识别这张照片？</strong><p>仅发送上方这张压缩图，经 Netlify 转给国内智谱。不会附上日记和其他照片。请避开人脸和个人信息。</p>
    <div class="vision-actions"><button type="button" class="dark" onclick="sendVision()">确认发送这张</button>${close}</div>`;
  if (v.phase === 'busy')
    body = `<div class="vision-actions"><strong role="status">智谱正在看图…</strong>${close}</div><p>你可以继续核对原来的内容。</p>`;
  if (v.phase === 'failed')
    body = `<p role="status">${esc(v.message)} 原有内容已保留。</p><div class="vision-actions"><button type="button" class="on" onclick="askVision()">再试一次</button>${close}</div>`;
  if (v.phase === 'done') {
    const title = `<div class="vision-actions"><strong>智谱识别 · 请核对</strong>${close}</div>`;
    if (label) {
      const read = Nutrition.readLabel(v.raw);
      body =
        title +
        `<p>${v.name ? esc(v.name) + ' · ' : ''}读到 ${read.bases.length} 个计量基准和 ${read.energies.length} 个能量值。采用后会替换当前标签，请重新核对食用量。</p>
        ${db.show ? `<pre>${esc(v.raw)}</pre>` : '<p>打开「显示热量」可对照识别文字。</p>'}
        <button type="button" class="on" onclick="adoptLabel()">采用这次读数</button>`;
    } else {
      body =
        title +
        `<p>${draft.items.length ? '点菜名替换第一项，点加号另加一道。' : '点菜名加入这一餐。'}请按实际吃的量修改份量。</p>` +
        v.names.map(visionChoice).join('');
    }
  }
  if (v.phase === 'used')
    body = `<div class="vision-actions"><strong>已采用智谱${label ? '读数' : '建议'}</strong>${close}</div><p>${label ? '请核对单位、包装规格和食用量。' : v.saved ? '已带入常吃食物的份量，请按实际调整。' : v.newFood ? '新食物还没有热量数据，可手动填写并存为常吃。' : '请核对菜名和份量，组合餐注意别重复记。'}</p>${v.names?.length > 1 ? '<button type="button" class="link" onclick="visionAlternatives()">查看其他候选</button>' : ''}`;
  return `<section class="vision-box" aria-label="智谱图片识别" aria-live="polite">${body}</section>`;
}
function dismissVision() {
  clearVision();
  renderScan();
}
function askVision() {
  if (!canUseVision() || !['working', 'review'].includes(draft.stage) || draft.vision?.phase === 'busy')
    return;
  if (draft.stage === 'working') {
    draft.token++;
    if (inference?.active) endEngine();
    draft.stage = 'preview';
    if (draft.mode === 'label') draft.items = [Nutrition.readLabel('').item];
    draft.issue = '';
    draft.skippedLocal = true;
  }
  clearVision();
  draft.vision = { phase: 'confirm', source: draft.photo, mode: draft.mode };
  renderScan();
  if (draft.stage === 'review') document.querySelector('.vision-box')?.scrollIntoView({ block: 'nearest' });
}
function imageBlob(canvas, quality) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b?.type === 'image/jpeg' ? resolve(b) : reject(Error('jpeg'))),
      'image/jpeg',
      quality,
    ),
  );
}
async function compressedVisionPhoto(source, mode) {
  // The canvas contains only visible pixels of the current crop. Never pass file metadata.
  let blob = await imageBlob(canvasPhoto(source, mode === 'label' ? 1500 : 1100), 0.87);
  if (blob.size > 1100000) blob = await imageBlob(canvasPhoto(source, 1100), 0.74);
  if (blob.size > 1100000) throw Error('size');
  return blob;
}
async function sendVision() {
  const d = draft,
    v = d?.vision,
    stage = d?.stage,
    initial = stage === 'preview';
  if (
    !canUseVision(d) ||
    (!initial && stage !== 'review') ||
    v?.phase !== 'confirm' ||
    v.source !== d.photo ||
    v.mode !== d.mode
  )
    return;
  const controller = new AbortController();
  v.controller = controller;
  v.phase = 'busy';
  renderScan();
  const same = () =>
    draft === d &&
    d.vision === v &&
    d.photo === v.source &&
    d.mode === v.mode &&
    d.stage === stage &&
    canUseVision(d);
  const timer = setTimeout(() => controller.abort(), initial ? 18000 : 32000);
  try {
    const photo = await compressedVisionPhoto(d.photo, d.mode);
    if (!same()) return;
    if (controller.signal.aborted) throw Error('timeout');
    const r = await fetch(recognitionURL + '?mode=' + d.mode, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: photo,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    });
    if (!same()) return;
    if (!r.ok) {
      const reason = await r.json().catch(() => null);
      if (reason?.error === 'quota') throw Error('quota');
      if (reason?.error === 'unreadable') throw Error('unreadable');
      if (r.status === 429) throw Error('busy');
      if (r.status === 504) throw Error('timeout');
      if (r.status === 422) throw Error('image');
      throw Error('service');
    }
    const result = await r.json();
    if (!same()) return;
    if (d.mode === 'plate') {
      const names = Array.isArray(result?.names)
        ? result.names.filter((n) => typeof n === 'string' && n.trim() && n.length <= 36).slice(0, 4)
        : [];
      if (!names.length) throw Error('none');
      v.names = names;
    } else {
      if (
        typeof result?.raw !== 'string' ||
        result.raw.length > 1600 ||
        !Nutrition.readLabel(result.raw).energies.length
      )
        throw Error('label');
      v.raw = result.raw;
      v.name = typeof result.name === 'string' ? result.name.slice(0, 36) : '';
    }
    v.phase = 'done';
    if (initial) {
      d.stage = 'review';
      renderScan();
      document.querySelector('.vision-box')?.scrollIntoView({ block: 'nearest' });
    }
  } catch (error) {
    if (!same()) return;
    v.phase = 'failed';
    const failures = {
      timeout: '这次识别超时了。',
      busy: '智谱免费模型正忙，可以稍后再试。',
      quota: '智谱暂时没有可用额度，请先用本机识别。',
      unreadable: '智谱这次的回答没读清，请核对照片后再试。',
      none: '智谱没认清食物，可以框选后再试。',
      label: '没读到可靠的能量和单位，请拍清表头和能量行。',
      jpeg: '请换张更清晰的照片。',
      image: '请换张更清晰的照片。',
      size: '请框选食物或表格后再试。',
    };
    const reason = controller.signal.aborted ? 'timeout' : error.message;
    // Only a fresh, blank preview can be replaced. A second opinion must never
    // discard locally recognised dishes, quantities or a manually edited label.
    if (initial) {
      const notice =
        reason === 'busy'
          ? '智谱正忙'
          : reason === 'timeout'
            ? '智谱响应超时'
            : ['none', 'label', 'unreadable'].includes(reason)
              ? '智谱没看清这张图'
              : '智谱暂时不可用';
      return useLocalPhoto(notice + '，已自动切换到本机识别。');
    }
    v.message = Object.prototype.hasOwnProperty.call(failures, reason)
      ? failures[reason]
      : '智谱暂时连不上，可继续使用本机识别。';
  } finally {
    clearTimeout(timer);
    if (d.vision === v && v.phase === 'busy') clearVision(d);
    if (same()) {
      const active = document.activeElement;
      const viewing = !active || active === document.body || active.closest?.('.vision-box');
      const current = document.querySelector('.vision-box');
      if (current && !viewing) current.outerHTML = visionPanel();
      else {
        renderScan();
        document.querySelector('.vision-box')?.scrollIntoView({ block: 'nearest' });
      }
    }
  }
}
function adoptLabel() {
  const d = draft,
    v = d?.vision;
  if (!canUseVision() || d.mode !== 'label' || v?.phase !== 'done' || !v.raw || v.source !== d.photo) return;
  const originalName = d.items[0]?.n?.trim();
  handleLabel(v.raw);
  d.items[0].n = originalName || v.name || '';
  d.fallbackNote = '';
  d.skippedLocal = false;
  v.phase = 'used';
  renderScan();
}
function adoptFood(index, append = false) {
  const d = draft,
    v = d?.vision;
  if (
    !canUseVision() ||
    d.mode !== 'plate' ||
    v?.phase !== 'done' ||
    v.source !== d.photo ||
    !v.names?.[index]
  )
    return;
  const { item, newFood, saved, badge } = visionFood(v.names[index]);
  if (badge === '已选') return;
  if (append || !d.items.length) d.items.push(item);
  else {
    d.items[0] = item;
    d.dishTitle = '';
    d.recalled = false;
  }
  d.issue = '';
  d.maybeLabel = false;
  d.fallbackNote = '';
  d.search = false;
  d.weak = false;
  v.phase = 'used';
  d.skippedLocal = false;
  v.newFood = newFood;
  v.saved = saved;
  renderScan();
}

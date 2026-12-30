'use strict';
let draft = null;
function libraryItem(id, allowPersonal = true) {
  const food = MealLibrary[id];
  if (!food) return null;
  if (allowPersonal && db.energy[id] != null) {
    return {
      id,
      n: food.n,
      by: 'serving',
      base: 1,
      amount: 1,
      unit: 'serving',
      energy: db.energy[id],
      energyUnit: 'kcal',
      origin: 'personal',
    };
  }
  return {
    id,
    n: food.n,
    by: 'g',
    base: 100,
    amount: food.g,
    unit: 'g',
    energy: food.k,
    energyUnit: 'kcal',
    origin: food.recipe ? 'recipe' : 'source',
  };
}
const freeItem = (n = '') => ({
  n,
  by: 'serving',
  base: 1,
  amount: 1,
  unit: 'serving',
  energy: '',
  energyUnit: 'kcal',
  origin: 'manual',
});
function defaultDraft(mode, log) {
  return {
    mode,
    visionFirst: !log && hasVisionService(),
    fallbackNote: '',
    stage: log ? 'review' : 'input',
    day: log?.day || (page === 3 ? day : today()),
    meal: log?.meal || mealDefault(),
    note: log?.note || '',
    log,
    look: log?.plateLook || '',
    remember: !!log?.plateLook,
    dishTitle: log?.dishTitle || '',
    photo: null,
    keep: log ? !!log.photo : mode === 'plate',
    original: null,
    items: log ? JSON.parse(JSON.stringify(log.items)) : [],
    picks: [],
    extras: [],
    ocr: null,
    raw: '',
    token: 0,
    openIndex: -1,
  };
}
function initScan() {
  const dialog = $('scanDialog');
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (draft?.adding) return stopExtra();
    closeScan();
  });
  window.addEventListener('pagehide', () => {
    clearVision();
    stopStream();
    endEngine();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && draft?.stage === 'camera') {
      stopStream();
      backToInput();
    }
  });
  // Only receive drops and pasted photos while the scanner is in use.
  dialog.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (draft?.stage === 'input') $('uploadArea')?.classList.add('over');
  });
  dialog.addEventListener('dragleave', () => $('uploadArea')?.classList.remove('over'));
  dialog.addEventListener('drop', (e) => {
    e.preventDefault();
    if (draft?.stage === 'input' && e.dataTransfer.files?.length) selectPhoto(e.dataTransfer.files[0]);
  });
  document.addEventListener('paste', (e) => {
    if (draft?.stage !== 'input' || !dialog.open) return;
    const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
    if (file) {
      e.preventDefault();
      selectPhoto(file);
    }
  });
}
function stopStream() {
  if (draft?.stream) {
    draft.stream.getTracks().forEach((track) => track.stop());
    draft.stream = null;
  }
}
function closeScan() {
  if (!draft) return;
  clearVision();
  stopStream();
  draft.token++;
  if (inference?.active) endEngine();
  draft = null;
  $('scanDialog').close();
  $('scanDialog').replaceChildren();
}
function openScan(mode, log, source, saveOnly = false) {
  if (draft) closeScan();
  closePop();
  draft = defaultDraft(mode, log);
  if (source) addShelfSelection(source, saveOnly);
  const previous = log || draft.sourceFood;
  const current = draft;
  renderScan();
  $('scanDialog').showModal();
  if (previous?.photo) {
    current.loadingPhoto = true;
    photoStore('get', previous.photo)
      .then(async (src) => {
        if (current !== draft || !src) return;
        const img = await readImage(src);
        if (current !== draft) return;
        draft.photo = canvasPhoto(img);
        draft.original = draft.photo;
        renderScan();
      })
      .catch(() => {})
      .finally(() => {
        current.loadingPhoto = false;
      });
  }
}
function backToInput() {
  stopLearning(draft);
  clearVision();
  if (draft?.adding) return stopExtra();
  stopStream();
  if (inference?.active) endEngine();
  draft.token++;
  draft.stage = 'input';
  draft.skippedLocal = false;
  draft.fallbackNote = '';
  draft.issue = '';
  draft.photo = null;
  draft.original = null;
  Object.assign(draft, {
    look: '',
    fromShelf: false,
    sourceFood: null,
    shelfOnly: false,
    keep: draft.mode === 'plate',
    remember: false,
    dishTitle: '',
    more: null,
    spots: [],
    similar: null,
    recalled: false,
    tile: null,
    turned: false,
  });
  renderScan();
}
function switchMode(mode) {
  if (mode === draft.mode) return;
  clearVision();
  const { day, meal, note, visionFirst } = draft;
  draft = { ...defaultDraft(mode), day, meal, note, visionFirst };
  renderScan();
}
function numberField(name, value, onInput, extra = '') {
  return `<input type="number" aria-label="${esc(name)}" value="${esc(value)}" inputmode="decimal" min="0" max="100000" step="any" oninput="${onInput};refreshTotal()" ${extra}>`;
}
function pickFileInputs() {
  return `<input type="file" hidden id="album" accept="image/*" onchange="selectPhoto(this.files[0]);this.value=''">
    <input type="file" hidden id="phone" accept="image/*" capture="environment" onchange="selectPhoto(this.files[0]);this.value=''">`;
}
function renderScan() {
  if (!draft) return;
  const { stage, mode, log } = draft;
  const dialog = $('scanDialog'),
    plate = mode === 'plate',
    review = stage === 'review';
  const title =
    stage === 'preview'
      ? draft.vision?.phase === 'busy'
        ? '正在识别'
        : '确认照片'
      : draft.shelfOnly
        ? draft.sourceFood?.savedId
          ? '编辑常吃食物'
          : '存为常吃'
        : log
          ? '编辑这一餐'
          : review
            ? plate
              ? '核对这一餐'
              : '核对营养表'
            : stage === 'camera'
              ? '拍照'
              : stage === 'crop'
                ? draft.adding
                  ? '再框一道菜'
                  : '框选识别区域'
                : plate
                  ? '拍照记一餐'
                  : '扫营养表';
  const previous = dialog.querySelector('.scan-scroll')?.scrollTop || 0;
  const switched = dialog.dataset.stage !== stage;
  dialog.className = 'scanner ' + (review && draft.photo ? 'wide ' : '') + stage;
  dialog.dataset.stage = stage;
  let body = '';
  if (stage === 'input') body = inputPanel();
  if (stage === 'preview') body = visionPreview();
  if (stage === 'camera')
    body = `<div class="shoot"><video autoplay playsinline muted id="feed"></video><p>${plate ? '将食物放在画面中央。' : '靠近标签，让表头、单位和能量行都清晰可见。'}</p><div class="row"><button class="on" onclick="backToInput()">取消</button><button class="dark" onclick="shutter()">${icon('camera')}拍下照片</button></div></div>`;
  if (stage === 'working')
    body = `<div class="progress-photo" id="previewFrame"></div><div class="progress-area">${fallbackMessage()}<strong id="scanStatus" role="status">正在处理图片…</strong><progress id="loading" max="100"></progress><span class="muted" id="loadNote">这一步只在本机处理</span>
    <div class="actions"><button class="on" onclick="backToInput()">取消识别</button>${draft.adding ? '' : `<button class="link" onclick="manualScan()">${plate ? '直接搜或写菜名' : '直接填营养表'}</button>`}</div>${canUseVision() && !draft.fallbackNote ? '<button class="link vision-shortcut" type="button" onclick="askVision()">改用智谱识别</button>' : ''}</div>`;
  if (stage === 'review') body = reviewPanel();
  if (stage === 'crop') body = cropPanel();
  dialog.innerHTML = `<div class="row scan-head"><h2 id="scanTitle">${title}</h2><div class="sub">${review ? eyeButton('scanEnergy()') : ''}<button type="button" class="icon-btn" aria-label="${draft.adding ? '返回这一餐' : '关闭拍照记录'}" onclick="${draft.adding ? 'stopExtra()' : 'closeScan()'}">${icon('close')}</button></div></div>
    <div class="scan-scroll">${body}</div>${review ? savePanel() : ''}${pickFileInputs()}`;
  if (review && $('foodFind')) filterFood('');
  if (!switched) dialog.querySelector('.scan-scroll').scrollTop = previous;
  if ($('previewFrame') && draft.photo) {
    const view = canvasPhoto(
      draft.adding && draft.tile ? draft.tile : draft.photo,
      stage === 'working' ? 700 : 1000,
    );
    $('previewFrame').append(view);
  }
  if (stage === 'crop') setupCrop();
  if (review) {
    showPhotoHints();
    if (!draft.shelfOnly) {
      $('when').oninput = (e) => {
        draft.day = e.target.value;
      };
      $('meal').onchange = (e) => {
        draft.meal = e.target.value;
      };
    }
    refreshTotal();
  }
}
function inputPanel() {
  const plate = draft.mode === 'plate';
  return `<div class="upload-body">
    <div class="segmented"><button class="${plate ? 'active' : ''}" aria-pressed="${plate}" onclick="switchMode('plate')">${icon('food')}饭菜照片</button>
      <button class="${plate ? '' : 'active'}" aria-pressed="${!plate}" onclick="switchMode('label')">${icon('scan')}营养表</button></div>
    <div class="drop-area" id="uploadArea">
      <div class="scan-spot">${icon(plate ? 'camera' : 'scan')}</div>
      <h3>${plate ? '拍下这餐吃了什么' : '对准包装上的营养表'}</h3>
      <p>${plate ? '从上方拍全餐盘。多道菜可以分开框选。' : '拍清表头、能量和单位，横着拍也能自动转正。'}</p>
      <div class="actions"><button class="dark" onclick="launchCamera()">${icon('camera')}拍照</button><button class="white" onclick="$('album').click()">${icon('image')}从相册选</button></div>
      <small class="drag-text">也可以把照片拖到这里，或直接粘贴</small>
    </div>
    ${visionPreference()}
    ${draft.issue ? `<p class="notice" role="alert">${esc(draft.issue)}</p>` : ''}
    <div class="row alternatives"><button class="link" onclick="trySample()"><span class="tiny-sample ${plate ? 'mini-plate' : 'mini-label'}" aria-hidden="true"></span>试试${plate ? '饭菜' : '营养表'}示例</button>
      <button class="link" onclick="manualScan()">${icon('pen')}${plate ? '手动选食物' : '手动填标签'}</button></div>
    ${!plate ? `<details><summary>粘贴营养表文字</summary><textarea aria-label="营养表文字" id="pasteNutrition" maxlength="5000" placeholder="每 100 克&#10;能量 2150 千焦"></textarea><button class="on" onclick="readTextLabel()">读取文字</button></details>` : ''}
    ${shelfLink(draft.mode)}
    ${/MicroMessenger|QQ\//i.test(navigator.userAgent)?'<p class="muted">若无法拍照，可从相册选择，或用右上角菜单在系统浏览器打开。</p>':''}
    <div class="hint">${icon('lock')}<span>${draft.visionFirst ? '预览并确认后，才会把这一张压缩图发给智谱。' : '本机识别不上传照片。'}${window.OfflineData ? '离线识别，无需联网。' : '本机模型首次使用需加载约 ' + (plate ? '36' : '18') + ' MB，建议使用 Wi-Fi。'}</span></div>
  </div>`;
}
async function launchCamera() {
  if (!draft) return;
  if (
    (navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches) ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    $('phone').click();
    return;
  }
  const current = draft,
    token = ++current.token;
  current.stage = 'camera';
  renderScan();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      audio: false,
    });
    if (current !== draft || token !== current.token) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    current.stream = stream;
    $('feed').srcObject = stream;
    await $('feed').play();
  } catch {
    if (current !== draft || token !== current.token) return;
    stopStream();
    current.issue = '请允许浏览器使用相机，或从相册选择照片。';
    current.stage = 'input';
    renderScan();
  }
}
function shutter() {
  if (!$('feed')?.videoWidth) return;
  const image = canvasPhoto($('feed'));
  stopStream();
  beginAnalysis(image);
}
async function requestImage(task) {
  const current = draft,
    token = ++current.token;
  try {
    const img = await task();
    if (current === draft && token === current.token) beginAnalysis(img);
  } catch (err) {
    if (current !== draft || token !== current.token) return;
    current.issue = err.message;
    current.stage = 'input';
    renderScan();
  }
}
function selectPhoto(file) {
  if (file) requestImage(() => getPhoto(file));
}
function trySample() {
  requestImage(() => samplePhoto(draft.mode));
}
function readTextLabel() {
  const text = val('pasteNutrition');
  if (!text) {
    $('pasteNutrition').focus();
    return;
  }
  draft.photo = null;
  draft.keep = false;
  handleLabel(text);
  draft.stage = 'review';
  renderScan();
}
function manualScan() {
  clearVision();
  draft.fallbackNote = '';
  draft.token++;
  if (inference?.active) endEngine();
  draft.stage = 'review';
  draft.issue = '';
  draft.picks = [];
  draft.extras = [];
  draft.raw = '';
  draft.ocr = null;
  draft.search = false;
  draft.maybeLabel = false;
  if (draft.mode === 'label')
    draft.items = [{ ...Nutrition.readLabel('').item, by: 'g', base: 100, unit: 'g' }];
  else draft.items = [];
  renderScan();
  if (draft.mode === 'plate') openFoodSearch(-1);
}

function updateProgress(stage, done, total) {
  if (!$('loading')) return;
  const messages = {
    preparing: '正在加载识别文件',
    retrying: '网络有点慢，正在重试',
    starting: '启动识别模型',
    scanning: draft.mode === 'plate' ? '正在辨认食物' : '正在定位标签文字',
    checking: '检查餐盘里的其他食物',
    reading: '正在读取营养表',
    orienting: '正在校正营养表方向',
  };
  const p = $('loading'),
    pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null;
  $('scanStatus').textContent =
    (messages[stage] || '正在识别') + (pct == null ? '…' : ' · ' + pct + '%');
  if (pct == null) p.removeAttribute('value');
  else p.value = pct;
  $('loadNote').textContent =
    stage === 'preparing' && !window.OfflineData
      ? '首次加载可能需要一会儿，不会再发送照片。'
      : '这一步只在本机处理';
}
async function beginAnalysis(canvas, keepOriginal = false, fallbackNote = '') {
  stopLearning(draft);
  clearVision();
  const current = draft;
  const originalName =
    keepOriginal && current.mode === 'label' && current.items[0]?.origin === 'label'
      ? current.items[0].n
      : '';
  const token = ++current.token;
  if (!keepOriginal) current.original = canvas;
  Object.assign(current, {
    photo: canvas,
    stage: 'working',
    picks: [],
    items: [],
    extras: [],
    raw: '',
    ocr: null,
    issue: '',
    weak: false,
    countEdited: false,
    invalidPack: '',
    maybeLabel: false,
    spots: [],
    look: '',
    remember: false,
    dishTitle: '',
    recalled: false,
    similar: null,
    more: null,
    tile: null,
    turned: false,
    search: false,
    openIndex: -1,
    skippedLocal: false,
    fallbackNote,
  });
  if (current.visionFirst && !keepOriginal && canUseVision(current)) {
    if (navigator.onLine !== false) return askVision();
    current.fallbackNote = '当前离线，已切换到本机识别。';
  }
  renderScan();
  try {
    const result = await analyzePhoto(canvas, current.mode, (...args) => {
      if (draft === current && token === current.token) updateProgress(...args);
    });
    if (draft !== current || token !== current.token) return;
    if (current.mode === 'plate') {
      current.look = PlateRecall.signature(result.feature);
      current.similar = PlateRecall.find(current.look, [...db.logs, ...db.savedFoods]);
      current.spots = result.spots || [];
      if (result.reject) {
        current.issue = result.maybeLabel
          ? '这张图更像包装，请试试「扫营养表」。'
          : '没有辨认出食物。可以框选餐盘重试，或直接选食物。';
        current.maybeLabel = result.maybeLabel;
      } else {
        current.picks = [
          ...new Set([...result.picks, ...(result.alternatives || []).filter((id) => MealLibrary[id])]),
        ];
        current.extras = result.extras;
        current.weak = result.weak;
        current.items = [libraryItem(result.picks[0])];
      }
    } else {
      if (result.rotation) {
        current.photo = canvasPhoto(canvas, 1600, result.rotation);
        current.turned = true;
      }
      handleLabel(result.text);
    }
  } catch (err) {
    if (current !== draft || token !== current.token) return;
    endEngine();
    current.issue = window.OfflineData
      ? '本机识别未完成。请用新版浏览器打开文件重试，或手动填写。'
      : '本机识别未完成。请检查网络或浏览器兼容性，重试或手动填写。';
    if (current.mode === 'label') current.items = [Nutrition.readLabel('').item];
  }
  if (originalName && current.items[0]) current.items[0].n = originalName;
  current.stage = 'review';
  renderScan();
}
function handleLabel(raw) {
  const read = Nutrition.readLabel(raw);
  draft.invalidPack = '';
  draft.countEdited = false;
  draft.raw = raw;
  draft.ocr = read;
  draft.items = [read.item];
  draft.issue = '';
  if (read.pairedChoices) draft.issue = '读到了两列，已按份量核对比例。请选择包装上要用的那一列。';
  else if (read.ambiguous) draft.issue = '发现多列或不同能量值，请选择同一列的计量方式和能量。';
  else if (!read.energies.length) draft.issue = '没读清能量和单位。请框选表格重试，或手动核对填写。';
  else if (!read.bases.length) draft.issue = '没读清表头。请核对是每 100 克、每份还是每包。';
}
function reanalyze(action) {
  stopLearning(draft);
  clearVision();
  if (action === 'crop') {
    draft.stage = 'crop';
    renderScan();
    return;
  }
  if (action === 'label') {
    draft.mode = 'label';
    draft.keep = false;
  }
  const canvas =
    action === 'restore'
      ? draft.original
      : action === 'rotate'
        ? canvasPhoto(draft.photo, 1600, 90)
        : draft.photo;
  beginAnalysis(canvas, true);
}
function cropPanel() {
  return `<div class="crop-pane">
    <p>拖动方框选取区域，拖动四角调整大小。${draft.mode === 'label' ? '记得包括表头和能量行。' : draft.adding ? '框住新的一道菜，之前选好的都会保留。' : '尽量只框住一道菜。'}</p>
    <div class="crop-bounds"><div id="cropSource"><div id="cropBox" tabindex="0" aria-label="裁剪框，方向键移动，按住 Shift 调整大小">
      ${['nw', 'ne', 'sw', 'se'].map((c) => `<span class="${c}" data-corner="${c}"></span>`).join('')}
    </div></div></div>
    <div class="row"><button class="on" onclick="stopExtra()">取消</button><button class="dark" onclick="applyCrop()">识别选中区域</button></div></div>`;
}
function setupCrop() {
  const host = $('cropSource'),
    box = $('cropBox'),
    image = canvasPhoto(draft.photo, 1100);
  host.prepend(image);
  draft.cut = draft.adding
    ? { x: 0.24, y: 0.24, w: 0.52, h: 0.52 }
    : { x: 0.07, y: 0.08, w: 0.86, h: 0.84 };
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  let drag = null;
  function paint() {
    const { x, y, w, h } = draft.cut;
    Object.assign(box.style, {
      left: x * 100 + '%',
      top: y * 100 + '%',
      width: w * 100 + '%',
      height: h * 100 + '%',
    });
  }
  function move(start, dx, dy, corner) {
    const { x, y, w, h } = start,
      cut = draft.cut;
    if (!corner) {
      cut.x = clamp(x + dx, 0, 1 - w);
      cut.y = clamp(y + dy, 0, 1 - h);
    } else {
      if (corner.includes('w')) {
        cut.x = clamp(x + dx, 0, x + w - 0.12);
        cut.w = w + x - cut.x;
      }
      if (corner.includes('e')) cut.w = clamp(w + dx, 0.12, 1 - x);
      if (corner.includes('n')) {
        cut.y = clamp(y + dy, 0, y + h - 0.12);
        cut.h = h + y - cut.y;
      }
      if (corner.includes('s')) cut.h = clamp(h + dy, 0.12, 1 - y);
    }
    paint();
  }
  box.onpointerdown = (e) => {
    drag = {
      start: { ...draft.cut },
      x: e.clientX,
      y: e.clientY,
      corner: e.target.dataset.corner,
      id: e.pointerId,
    };
    box.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  box.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const rect = host.getBoundingClientRect();
    move(drag.start, (e.clientX - drag.x) / rect.width, (e.clientY - drag.y) / rect.height, drag.corner);
  };
  box.onlostpointercapture = () => {
    drag = null;
  };
  box.onkeydown = (e) => {
    const d = {
      ArrowLeft: [-0.02, 0],
      ArrowRight: [0.02, 0],
      ArrowUp: [0, -0.02],
      ArrowDown: [0, 0.02],
    }[e.key];
    if (d) {
      e.preventDefault();
      move({ ...draft.cut }, d[0], d[1], e.shiftKey ? 'se' : '');
    }
  };
  paint();
}
function applyCrop() {
  const { x, y, w, h } = draft.cut,
    canvas = draft.photo;
  const part = canvasPhoto(canvas, 1600, 0, [
    x * canvas.width,
    y * canvas.height,
    w * canvas.width,
    h * canvas.height,
  ]);
  if (draft.adding) return scanExtra(part);
  beginAnalysis(part, true);
}
function scanEnergy() {
  switchEnergy();
  renderScan();
}
function reviewPanel() {
  const { mode, photo, log, issue } = draft,
    plate = mode === 'plate',
    locked = log || draft.shelfOnly;
  const picture = photo
    ? `<div class="scan-picture">
    <button type="button" id="previewFrame" aria-label="放大照片" onclick="viewPhoto(draft.photo.toDataURL('image/jpeg',.94))"><span>${icon('expand')}</span></button>
    ${
      !locked
        ? `<div class="image-actions">
      <button class="link" onclick="backToInput()">${icon('camera')}换照片</button>
      <button class="link" onclick="reanalyze('rotate')">${icon('rotate')}旋转</button>
      <button class="link" onclick="reanalyze('crop')">${icon('crop')}框选重认</button>
      ${draft.photo !== draft.original ? `<button class="link" onclick="reanalyze('restore')">原图</button>` : ''}
    </div>`
        : ''
    }
    <label class="check-line"><input type="checkbox" ${draft.keep ? 'checked' : ''} onchange="draft.keep=this.checked">在本机保留这张缩略图</label>
    ${!locked ? '<small class="image-note">框选或旋转会重新识别，并替换本次结果。</small>' : ''}
    </div>
  `
    : '';
  return `<div class="review-layout">
    ${picture}
    <div class="review-details">
      ${fallbackMessage()}
      ${visionPanel()}
      ${localAlternative()}
      ${!locked && !photo && !draft.fromShelf ? `<button class="link retake" onclick="backToInput()">${icon('camera')}改用照片</button>` : ''}
      ${draft.fromShelf ? `<p class="food-origin">${icon('shelf')}${draft.shelfOnly ? '只保存常吃食物，不改动日记。' : '来自我的食物，按这次吃的量调整。'}</p>` : ''}
      ${
        issue
          ? `<div role="status" class="notice">${esc(issue)}
        ${draft.maybeLabel && plate ? `<button class="link" onclick="reanalyze('label')">用这张图扫营养表</button>` : photo && !log && !draft.raw && (!plate || !draft.items.length) ? `<button class="link" onclick="reanalyze('retry')">重试</button>` : ''}
      </div>`
          : ''
      }
      ${draft.turned ? `<p class="auto-up">${icon('rotate')}营养表已自动转正</p>` : ''}
      ${plate ? foodReview() : labelReview()}
      <div class="form-end">
        ${
          draft.shelfOnly
            ? draft.sourceFood?.savedId
              ? `<button type="button" class="warn" onclick="removeSaved()">${icon('trash')}从常吃移除</button>`
              : '<p class="muted">以后即使删掉原日记，这款食物也会保留。</p>'
            : `
        ${whenFields(draft)}
        <textarea rows="2" id="scanMemo" aria-label="随手记" maxlength="1600" placeholder="随手记点什么（选填）" oninput="draft.note=this.value">${esc(draft.note)}</textarea>
        ${log ? `<button type="button" class="warn" onclick="removeLog(${Number(log.id)})">${icon('trash')}删除这条记录</button>` : ''}`
        }
      </div>
    </div>
  </div>`;
}
function savePanel() {
  const only = draft.shelfOnly;
  const action = only
    ? draft.sourceFood?.savedId
      ? '保存修改'
      : '存为常吃'
    : draft.log
      ? '保存修改'
      : '记到日记';
  return `<div class="scan-foot">
    <p id="saveError" role="alert" hidden></p>
    <div class="row"><div id="scanTotal" aria-live="polite"></div><div class="save-actions">
      ${!only && !draft.log && !draft.fromShelf ? `<button class="on" onclick="storeScan(true)">只存常吃</button>` : ''}
      <button class="dark" id="saveScan" onclick="storeScan()">${icon('check')}${action}</button></div></div>
  </div>`;
}
function shownEnergy(k) {
  if (k === null) return '未估算';
  if (k > 0 && k < 1) return '少于 1 千卡';
  return '约 ' + Math.round(k) + ' 千卡';
}
function refreshTotal() {
  if (!draft || !$('scanTotal')) return;
  $('saveError').hidden = true;
  const summary = Nutrition.totals(draft.items);
  draft.items.forEach((entry, i) => {
    if (draft.mode === 'plate') markPortions(i, entry);
    if ($('foodTotal' + i)) $('foodTotal' + i).textContent = shownEnergy(Nutrition.compute(entry));
  });
  let html = `<span>${icon('lock')}只记在本机</span>`;
  if (db.show) {
    html =
      summary.k == null
        ? `<span>${draft.mode === 'label' ? '待核对标签' : '热量未估算'}</span>`
        : `<small>本次估算</small><strong>${shownEnergy(summary.k)}</strong>`;
  }
  $('scanTotal').innerHTML = html;
  if ($('labelMath')) {
    const it = draft.items[0];
    const source = it.energyUnit === 'kj' ? it.energy + ' 千焦 ÷ 4.184' : it.energy + ' 千卡';
    const multiplier = it.unit === it.by ? it.amount + ' ÷ ' + it.base : it.amount + ' ÷ ' + it.size;
    $('labelMath').textContent =
      summary.k == null
        ? '填好数值后会自动换算。'
        : source + ' × ' + multiplier + ' ≈ ' + Nutrition.round(summary.k) + ' 千卡';
  }
  if ($('packCount')) {
    const count = packCount(draft.items[0]);
    $('scanDialog')
      .querySelectorAll('.pack-quick button')
      .forEach((btn, i) => btn.setAttribute('aria-pressed', String(count === [0.5, 1, 2][i])));
  }
  if ($('snackMatches')) {
    const it = draft.items[0];
    $('snackMatches').hidden = !!it.n.trim() || !matchingSnacks(it, draft.labelChoices).length;
  }
}
function chip(id, func, prefix = '') {
  return `<button class="chip" onclick="${func}('${id}')">${prefix}${esc(MealLibrary[id].n)}</button>`;
}
function foodReview() {
  const d = draft,
    options = d.picks.filter((id) => !d.items.some((it) => it.id === id));
  const active = new Set(
    d.items.flatMap((it) => [it.id, ...Object.keys(MealLibrary[it.id]?.recipe || {})]),
  );
  const extra = d.extras.filter(
    (id) => !active.has(id) && !Object.keys(MealLibrary[id]?.recipe || {}).some((k) => active.has(k)),
  );
  return `<div class="meal-editor">
    ${matchPanel()}
    ${extraResult()}
    ${d.picks.length ? `<p class="review-guide">${d.weak ? '有几道菜看起来很像，请确认菜名。' : '请核对菜名和实际份量。'}克数按常见份量预填，照片无法称重。</p>` : ''}
    <div class="food-items">${d.items.map((it, i) => foodRow(it, i)).join('')}</div>
    ${
      options.length && d.items.length
        ? `<div class="option-set"><span>认错了？换成</span>${options
            .slice(0, 4)
            .map((id) => chip(id, 'replaceFirst'))
            .join('')}</div>`
        : ''
    }
    ${
      options.length > 4 && d.items.length
        ? `<details class="similar-plates"><summary>查看其他相似菜名</summary>
        <div class="option-set">${options
          .slice(4)
          .map((id) => chip(id, 'replaceFirst'))
          .join('')}</div>
        <button class="link" onclick="openFoodSearch(0)">都不对，直接搜或写菜名</button></details>`
        : ''
    }
    ${spotChips(extra)}
    ${d.openIndex === -1 && d.search ? searchArea() : `<div class="add-food-buttons">${d.photo && !d.log && !d.shelfOnly && d.items.length ? `<button class="add-food frame-food" onclick="startExtra()">${icon('crop')}再框一道</button>` : ''}<button class="add-food" onclick="openFoodSearch(-1)">${icon('plus')}${d.items.length ? '手动加菜' : '选择食物或输入菜名'}</button></div>`}
    ${rememberPanel()}
  </div>`;
}
function foodRow(item, i) {
  const source = MealLibrary[item.id];
  const hint =
    item.origin === 'personal'
      ? '按你保存的每份热量'
      : item.origin === 'recipe'
        ? '示例配方'
        : item.origin === 'source'
          ? '食物库参考'
          : item.origin === 'manual'
            ? '手动填写'
            : '已调整';
  const basis = item.by === 'serving' ? '每份' : '每 100 克';
  const actions = `<div class="mini-tools"><button class="link" onclick="openFoodSearch(${i})">${i === 0 && draft.picks.length ? '认错了？改菜名' : '更换'}</button><button class="icon-btn" aria-label="移除${esc(item.n)}" onclick="deleteItem(${i})">${icon('close')}</button></div>`;
  const grams = item.by === 'g';
  const portion = foodPortion(item);
  const composition = source?.recipe;
  const p = 'draft.items[' + i + ']';
  return `<div class="food-row">
    <div class="row item-head">${!source ? `<input maxlength="80" placeholder="食物名称" aria-label="食物名称" value="${esc(item.n)}" oninput="${p}.n=this.value">` : `<b>${esc(item.n)}</b>`}${actions}</div>
    ${draft.search && draft.openIndex === i ? searchArea() : ''}
    ${!source ? customMeasure(item, i) : ''}
    <div class="row amount-row">
      <div class="with-unit">${numberField('实际食用量（' + item.n + '）', item.amount, p + '.amount=this.value', 'id="amount' + i + '"')}<span>${grams ? '克' : '份'}</span></div>
      <div class="quick portion-options">${[
        [1 / 3, '⅓ 份'],
        [0.5, '半份'],
        [1, '一份'],
        [2, '两份'],
      ]
        .map(
          ([factor, label]) =>
            `<button type="button" aria-pressed="${Math.abs(item.amount - portion * factor) < 0.005}" onclick="adjustPortion(${i},${factor})">${label}</button>`,
        )
        .join('')}</div>
    </div>
    <div class="row source-line"><span>${hint}${grams ? ' · 一份 ' + portion + ' 克' : ''}</span>${db.show ? `<strong id="foodTotal${i}"></strong>` : ''}</div>
    ${
      grams && source
        ? `<details class="formula portion-edit" ${item.gramsPerServing ? 'open' : ''}><summary>自定义一份的重量</summary>
      <div class="with-unit prefix"><span>一份</span>${numberField('一份多少克（' + item.n + '）', item.gramsPerServing ?? '', `setPortion(${i},this.value)`, `id="portionSize${i}" placeholder="默认 ${source.g}"`)}<span>克</span></div>
      <small>填好后点「半份」或「一份」修改实际食用量。</small></details>`
        : ''
    }
    ${source?.a?.includes('douhua') ? douhuaChoices(item, i) : ''}
    ${
      composition && item.origin === 'recipe' && Object.keys(composition).length > 1
        ? `<details class="formula"><summary>查看配方或分开调整</summary>
      <p>${source.a?.includes('douhua') ? '用嫩豆腐和水或汤汁近似估算，可按实际用料调整。' : '一份参考用量，部分食材为近似替代。'}</p>
      <p>${Object.entries(composition)
        .map(([id, g]) => esc(MealLibrary[id].n) + ' ' + g + ' 克')
        .join('、')}</p>
      <button class="link" onclick="expandRecipe(${i})">拆成食材，逐项修改</button></details>`
        : ''
    }
    ${
      db.show
        ? `<details class="formula" ${item.origin === 'manual' ? 'open' : ''}><summary>${basis}热量${item.energy !== '' ? ' · ' + Nutrition.round(item.energy) + ' 千卡' : ''}</summary>
      <div class="with-unit">${numberField(basis + '千卡（' + item.n + '）', item.energy, p + '.energy=this.value;' + p + ".origin='edited';this.closest('details').querySelector('summary').textContent='" + basis + "热量（已修改）'")}<span>千卡</span></div>
      ${source?.fdc ? '<p>USDA FoodData Central · ' + source.fdc + '</p>' : ''}</details>`
        : ''
    }
  </div>`;
}
function foodPortion(item) {
  return item.by === 'g' ? +item.gramsPerServing || MealLibrary[item.id]?.g || 100 : 1;
}
function customMeasure(item, i) {
  return `<div class="custom-measure">
    <select aria-label="食物计量方式" onchange="changeFoodMeasure(${i},this.value)">
    ${optionList(['serving', 'g'], item.by, { serving: '按份', g: '按克' })}</select>
    <div class="with-unit prefix"><span>一份</span>${numberField('一份多少克', item.gramsPerServing ?? '', `setPortion(${i},this.value)`, `id="portionSize${i}" placeholder="选填"`)}<span>克</span></div>
  </div>`;
}
function setPortion(i, value) {
  const it = draft.items[i];
  if (value === '' && (it.by === 'serving' || MealLibrary[it.id])) delete it.gramsPerServing;
  else it.gramsPerServing = value;
  const row = $('amount' + i)?.closest?.('.food-row');
  if (!row || it.by !== 'g') return;
  const hint = row.querySelector('.source-line span');
  if (hint)
    hint.textContent = (it.gramsPerServing ? '自定义' : '参考') + ' · 一份 ' + foodPortion(it) + ' 克';
}
function changeFoodMeasure(i, by) {
  const it = draft.items[i];
  if (it.by === by) return;
  if (!Nutrition.positive(it.gramsPerServing) && it.energy !== '') {
    renderScan();
    return showScanIssue('先填一份多少克，才能一起换算热量。', 'portionSize' + i);
  }
  const g = +it.gramsPerServing || 100,
    grams = by === 'g';
  if (it.energy !== '') it.energy = Number((+it.energy * (grams ? 100 / g : g / 100)).toFixed(6));
  if (it.amount !== '') it.amount = Number((+it.amount * (grams ? g : 1 / g)).toFixed(5));
  Object.assign(it, { by, unit: by, base: grams ? 100 : 1, gramsPerServing: g });
  renderScan();
}
function adjustPortion(i, factor) {
  const it = draft.items[i];
  adjustAmount(i, Number((foodPortion(it) * factor).toFixed(it.by === 'g' ? 2 : 4)));
}
function douhuaChoices(it, i) {
  const choices = libraryEntries.filter(([, f]) => f.a?.includes('douhua'));
  return `<div class="flavor-choices"><span>选口味</span>${choices.map(([id, f]) => `<button class="chip" aria-pressed="${id === it.id}" onclick="chooseFlavor(${i},'${id}')">${f.n.includes('原味') ? '原味' : f.n.replace(/豆花|豆腐脑/g, '') + '味'}</button>`).join('')}</div>`;
}
function chooseFlavor(i, id) {
  const prev = draft.items[i];
  if (prev.id === id) return;
  const next = libraryItem(id, false);
  if (prev.by === 'g') next.amount = prev.amount;
  if (prev.gramsPerServing) next.gramsPerServing = prev.gramsPerServing;
  draft.items[i] = next;
  draft.search = false;
  renderScan();
}
function expandRecipe(i) {
  const item = draft.items[i],
    food = MealLibrary[item.id];
  if (!food?.recipe || !Nutrition.positive(item.amount)) return showScanIssue('请先输入实际食用量。');
  const separated = Object.entries(food.recipe).map(([id, g]) => ({
    ...libraryItem(id, false),
    amount: Math.max(0.01, Nutrition.round((g * item.amount) / food.g)),
  }));
  draft.items.splice(i, 1, ...separated);
  draft.picks = [];
  draft.extras = [];
  draft.search = false;
  draft.issue = '已按当前克数拆分。示例配方可能使用相近食材，请按实际用量调整。';
  renderScan();
}
function adjustAmount(i, value) {
  draft.items[i].amount = value;
  const input = $('amount' + i);
  if (input) input.value = value;
  refreshTotal();
}
function deleteItem(i) {
  draft.items.splice(i, 1);
  draft.search = false;
  if (i === 0) draft.picks = [];
  if (!draft.items.length) openFoodSearch(-1);
  else renderScan();
}
function replaceFirst(id) {
  draft.items[0] = libraryItem(id);
  draft.search = false;
  renderScan();
}
function appendItem(id) {
  draft.items.push(libraryItem(id));
  draft.search = false;
  renderScan();
}
function openFoodSearch(index) {
  draft.openIndex = index;
  draft.search = true;
  renderScan();
  const target = $('foodFind');
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest' });
}
function searchArea() {
  return `<div class="food-search"><div class="row">
    <input id="foodFind" aria-label="查找食物" type="search" maxlength="80" placeholder="搜菜名、食材或自行输入" oninput="filterFood(this.value)">
    <button class="link" onclick="draft.search=false;renderScan()">收起</button></div><div class="option-set" id="foodResults"></div></div>`;
}
function filterFood(query) {
  const norm = (x) => x.toLowerCase().replaceAll('西兰', '西蓝').replaceAll('飯', '饭').trim();
  const value = norm(query);
  const common = [
    'R01',
    'egg',
    'breast',
    'broccoli',
    'oil',
    'apple',
    'banana',
    'milk',
    'sunny',
    'tofu',
    'salmon',
    'R09',
  ];
  const menu = value
    ? libraryEntries
        .filter(([, x]) => norm(x.n + ' ' + (x.a || '')).includes(value))
        .sort((a, b) => Number(norm(b[1].n).startsWith(value)) - Number(norm(a[1].n).startsWith(value)))
        .map((x) => x[0])
    : common;
  const unique = menu.filter(
    (id, i) => menu.findIndex((k) => MealLibrary[k].n === MealLibrary[id].n) === i,
  );
  const custom = db.user
    .map((d, i) => ({ d, i }))
    .filter((x) => norm(x.d.n).includes(value))
    .slice(0, 4);
  $('foodResults').innerHTML =
    pastFoodChips(value) +
    custom
      .map((x) => `<button class="chip" onclick="selectCustom(${x.i})">${esc(x.d.n)}</button>`)
      .join('') +
    unique
      .slice(0, 15)
      .map((id) => chip(id, 'chooseFood'))
      .join('') +
    `<button class="chip create" onclick="chooseFood()">${icon('plus')}${value ? '自填「' + esc(query.trim().slice(0, 12)) + '」' : '手动填写'}</button>`;
}
function selectCustom(index) {
  const x = db.user[index];
  chooseFood(null, { ...freeItem(x.n), id: x.id, energy: db.energy[x.id] ?? '' });
}
function chooseFood(id, explicit) {
  const entry = explicit || (id ? libraryItem(id) : freeItem(val('foodFind')));
  if (draft.openIndex === -1) draft.items.push(entry);
  else draft.items[draft.openIndex] = entry;
  if (draft.openIndex === 0) {
    draft.picks = [];
    if (draft.items.length === 1) draft.dishTitle = '';
  }
  draft.search = false;
  draft.issue = '';
  renderScan();
}

function optionList(keys, selected, names = Nutrition.units) {
  return keys
    .map((k) => `<option value="${k}" ${selected === k ? 'selected' : ''}>${names[k]}</option>`)
    .join('');
}
function packageEditor(it) {
  if (!['g', 'ml', 'serving'].includes(it.by)) return '';
  const asServings = it.by === 'serving';
  const value = packageBase(it),
    count = packCount(it);
  const tag = packWord(it),
    name = asServings ? '每' + tag + '有几份' : '每' + tag + '净含量';
  return `<div class="pack-editor"><div class="pack-pair">
    <div><label for="packSize">${name}</label><div class="with-unit">
      ${numberField(name, value || '', 'editPackSize(this.value)', 'id="packSize" placeholder="选填"')}<span>${Nutrition.units[it.by]}</span></div></div>
    <div><label for="packCount">${tag === '瓶' ? '喝了几瓶' : '吃了几包'}</label><div class="with-unit">
      ${numberField('实际' + tag + '数', count ? Nutrition.round(count) : '', 'typePackCount(this.value)', 'id="packCount" placeholder="如 0.5"')}<span>${tag}</span></div></div>
    </div>
    <div class="quick pack-quick">${[
      [0.5, '半'],
      [1, '整'],
      [2, '两'],
    ]
      .map(
        ([n, label]) =>
          `<button type="button" onclick="fromPack(${n})" aria-pressed="${n === count}">${label + tag}</button>`,
      )
      .join('')}</div>
    <small id="packHint">${value ? '修改食用量或' + tag + '数，另一项会自动换算。' : '想按' + tag + '记，先填' + name + '。'}</small></div>`;
}
function setPackSize(it, size) {
  if (it.by === 'serving') it.perPack = size;
  else it.net = size ? { size, sizeUnit: it.by } : null;
}
function syncPackInput(it) {
  const count = packCount(it);
  if ($('packCount')) $('packCount').value = count ? Number(count.toFixed(4)) : '';
}
function editPackSize(value) {
  const it = draft.items[0],
    n = $('packCount').value;
  const valid = Nutrition.positive(value);
  setPackSize(it, valid ? +value : null);
  draft.invalidPack = value && !valid ? 'packSize' : '';
  if (!valid) {
    $('packHint').textContent = value ? '包装规格要大于零。' : '可以直接填上面的实际食用量。';
    if (!value) $('packCount').value = '';
    return;
  }
  // Only keep a manually chosen package count fixed. A typed weight stays fixed.
  if (draft.countEdited && n) typePackCount(n);
  else syncPackInput(it);
  $('packHint').textContent = '食用量和' + packWord(it) + '数会自动换算。';
}
function typeEatenAmount(value) {
  const it = draft.items[0];
  it.amount = value;
  draft.countEdited = false;
  draft.invalidPack = $('packSize')?.value && !packageBase(it) ? 'packSize' : '';
  syncPackInput(it);
}
function typePackCount(value) {
  const it = draft.items[0],
    size = packageBase(it);
  draft.countEdited = true;
  draft.invalidPack =
    !size && value ? 'packSize' : value && !Nutrition.positive(value) ? 'packCount' : '';
  if (!size && value) $('packHint').textContent = '请先填左边的包装规格，才能换算。';
  const amount = size && Nutrition.positive(value) ? Number((size * value).toFixed(6)) : '';
  Object.assign(it, { unit: it.by, amount });
  $('amount0').value = amount;
  if ($('eatenUnit')) $('eatenUnit').value = it.by;
}
function fromPack(factor) {
  const size = Nutrition.num(val('packSize')),
    it = draft.items[0];
  if (!Nutrition.positive(size)) return showScanIssue('请填写包装上的净含量或总份数。', 'packSize');
  setPackSize(it, size);
  useQuantity(Number((size * factor).toFixed(6)), it.by, true);
}
function labelReview() {
  const d = draft,
    it = d.items[0],
    read = d.ocr,
    measure = it.by === 'serving' || it.by === 'pack';
  const tag = it.by === 'serving' ? '份' : packWord(it);
  const needBasis = read?.bases.length > 1;
  const needEnergy = read?.energies.length > 1 && !read?.pairedChoices;
  const dims = optionList(['g', 'ml', 'serving', 'pack'], it.by, {
    g: '克 (g)',
    ml: '毫升 (mL)',
    serving: '每份',
    pack: '每包',
  });
  const energy = optionList(['kcal', 'kj'], it.energyUnit, { kcal: '千卡 (kcal)', kj: '千焦 (kJ)' });
  const candidates = needBasis
    ? `<div class="option-set">${read.bases
        .map((b, j) => {
          const choice = read.pairedChoices?.[j];
          const energyText =
            db.show && choice
              ? ' · ' + choice.energy + (choice.energyUnit === 'kj' ? ' 千焦' : ' 千卡')
              : '';
          return `<button class="chip ${b.by === it.by && b.base === +it.base ? 'selected' : ''}" onclick="selectBasis(${j})">每${b.base === 1 && ['pack', 'serving'].includes(b.by) ? '' : b.base}${Nutrition.units[b.by]}${energyText}</button>`;
        })
        .join('')}</div>`
    : '';
  const energyChoices = needEnergy
    ? `<div class="option-set">${read.energies.map((v, j) => `<button class="chip ${v.energy === +it.energy && v.energyUnit === it.energyUnit ? 'selected' : ''}" onclick="selectEnergy(${j})">${v.energy} ${v.energyUnit === 'kj' ? 'kJ' : 'kcal'}</button>`).join('')}</div>`
    : '';
  const shortcuts = [];
  if (measure) {
    for (const [label, n] of [
      ['半' + tag, 0.5],
      ['一' + tag, 1],
      ['两' + tag, 2],
    ])
      shortcuts.push([label, n, it.by]);
  } else if (it.by) {
    if (it.portion?.sizeUnit === it.by) shortcuts.push(['一份', it.portion.size, it.by]);
  }
  return `<div class="label-editor">
    <p class="review-guide">${db.show ? '对照包装核对表头、数值和小数点，再填实际吃了多少。' : '当前已隐藏热量。点「显示热量」可以核对识别的能量值。'}</p>
    ${snackMatches(it)}
    <label for="snackName">食物名称 <small>起个名字，下次直接选</small></label>
    <input type="text" id="snackName" value="${esc(it.n)}" placeholder="例如 燕麦饼干" maxlength="90" oninput="draft.items[0].n=this.value;refreshTotal()">
    ${d.fromShelf && !d.shelfOnly ? `<details class="stored-label" ${d.showBasis ? 'open' : ''} ontoggle="if(draft && this.isConnected) draft.showBasis=this.open"><summary>核对已存的营养表</summary>` : ''}
    <label for="basisUnit">营养表标示基准</label>
    ${candidates}
    <div class="pair">${measure ? `<div class="text-box">每 1 ${tag}</div>` : `<div class="with-unit prefix"><span>每</span>${numberField('标示基准数值', it.base, 'draft.items[0].base=this.value', 'id="basis" placeholder="100"')}</div>`}
      <select id="basisUnit" aria-label="标示基准单位" onchange="changeBasis(this.value)"><option disabled value="" ${it.by ? '' : 'selected'}>选择单位</option>${dims}</select>
    </div>
    ${
      measure
        ? `<label for="servingSize">每${tag}含量 <small>按克或毫升记录时填写</small></label>
      <div class="pair">${numberField('每' + tag + '含量', it.size, 'draft.items[0].size=this.value;syncPackInput(draft.items[0])', 'id="servingSize" placeholder="选填"')}<select aria-label="每份含量单位" onchange="changeSizeUnit(this.value)">${optionList(['g', 'ml'], it.sizeUnit)}</select></div>`
        : ''
    }
    ${
      db.show
        ? `<label for="labelEnergy">标签上的能量</label>${energyChoices}
    <div class="pair">${numberField('标签能量', it.energy, 'draft.items[0].energy=this.value', 'id="labelEnergy" placeholder="照包装填写"')}<select aria-label="标签能量单位" onchange="draft.items[0].energyUnit=this.value;refreshTotal()">${energy}</select></div>`
        : ''
    }
    ${d.fromShelf && !d.shelfOnly ? '</details>' : ''}
    <label for="amount0">实际食用量</label>
    <div class="pair">${numberField('实际食用量', it.amount, 'typeEatenAmount(this.value)', 'id="amount0" placeholder="吃了多少"')}
    <select id="eatenUnit" aria-label="实际食用单位" onchange="changeEatenUnit(this.value)" ${measure ? '' : 'disabled'}>${it.by ? optionList(measure ? [it.by, it.sizeUnit] : [it.by], it.unit) : '<option>先选基准</option>'}</select></div>
    <div class="option-set">${shortcuts.map(([label, qty, unit]) => `<button class="chip" onclick="useQuantity(${Number(qty)},'${unit}')">${label} · ${qty} ${Nutrition.units[unit]}</button>`).join('')}</div>
    ${packageEditor(it)}
    ${db.show ? '<p class="calc-line" id="labelMath"></p>' : ''}
    ${db.show && d.raw ? `<details class="raw"><summary>核对识别文字</summary><pre>${esc(d.raw)}</pre></details>` : ''}
  </div>`;
}
function changeBasis(by, amount) {
  draft.invalidPack = '';
  draft.countEdited = false;
  const it = draft.items[0],
    counting = ['serving', 'pack'].includes(by);
  const size = by === 'serving' ? it.portion : by === 'pack' ? it.net : null;
  Object.assign(it, {
    by,
    base: amount || (counting ? 1 : 100),
    amount: counting ? 1 : '',
    unit: by,
    size: size?.size || '',
    sizeUnit: size?.sizeUnit || 'g',
  });
  if (draft.ocr?.energies.length > 1) {
    const i = draft.ocr.bases.findIndex((b) => b.by === by && b.base === it.base);
    const matched = draft.ocr.pairedChoices?.[i];
    if (matched) Object.assign(it, matched);
    else it.energy = '';
  }
  renderScan();
}
function selectBasis(i) {
  const option = draft.ocr.bases[i];
  changeBasis(option.by, option.base);
}
function selectEnergy(i) {
  Object.assign(draft.items[0], draft.ocr.energies[i]);
  renderScan();
}
function changeSizeUnit(unit) {
  const it = draft.items[0];
  if (it.unit !== it.by) {
    it.unit = unit;
    it.amount = '';
  }
  it.sizeUnit = unit;
  renderScan();
}
function changeEatenUnit(unit) {
  const it = draft.items[0];
  if (it.unit === unit) return;
  const haveSize = Nutrition.positive(it.size) && Nutrition.positive(it.amount);
  it.amount = haveSize
    ? Number((unit === it.by ? it.amount / it.size : it.amount * it.size).toFixed(6))
    : '';
  it.unit = unit;
  renderScan();
}
function useQuantity(amount, unit, fromCount = false) {
  draft.countEdited = fromCount;
  draft.invalidPack = '';
  Object.assign(draft.items[0], { amount, unit });
  renderScan();
}
function showScanIssue(message, id) {
  const box = $('saveError');
  if (id) {
    const el = $(id);
    const panel = el?.closest?.('details');
    if (panel) panel.open = true;
    el?.focus();
  }
  box.textContent = message;
  box.hidden = false;
}
async function storeScan(saveOnly = false) {
  if (!draft || draft.saving) return;
  const d = draft,
    items = d.items,
    old = d.log || d.sourceFood;
  saveOnly = saveOnly || d.shelfOnly;
  if (d.loadingPhoto) return showScanIssue('缩略图还在读取，稍等一下再保存。');
  if (d.learning) return showScanIssue('正在准备下次拍照提醒，请稍等或取消勾选。');
  if (!items.length) return showScanIssue('请先选择一种食物。');
  if (!saveOnly && (!d.day || !$('when').checkValidity()))
    return showScanIssue('请选择记录日期。', 'when');
  if (saveOnly && d.mode === 'label' && !items[0].n.trim())
    return showScanIssue('给这款零食或饮料起个名字，下次更好找。', 'snackName');
  if (d.mode === 'label' && d.invalidPack)
    return showScanIssue('请核对包装规格和包数，或直接填实际食用量。', d.invalidPack);
  for (const [i, item] of items.entries()) {
    if (!item.n.trim() && d.mode === 'plate') return showScanIssue('请先补上食物名称。');
    if (!item.by || !Nutrition.positive(item.base))
      return showScanIssue('请确认营养表上的标示基准。', 'basisUnit');
    if (!Nutrition.positive(item.amount) && !(saveOnly && d.mode === 'label' && item.amount === ''))
      return showScanIssue('请填写大于 0 的实际食用量。', 'amount' + i);
    if (item.gramsPerServing !== undefined && !Nutrition.positive(item.gramsPerServing))
      return showScanIssue('请核对一份的重量。', 'portionSize' + i);
    if (item.by !== item.unit && !Nutrition.positive(item.size))
      return showScanIssue('请填写每份或每包的含量，或改用份数记录。', 'servingSize');
    if (
      item.energy !== '' &&
      (Nutrition.compute(item.amount === '' ? { ...item, amount: 1 } : item) === null ||
        Nutrition.kcal(item.energy, item.energyUnit) === null)
    )
      return showScanIssue('请核对能量数值、单位和实际食用量。');
    if (d.mode === 'label' && db.show && item.energy === '')
      return showScanIssue('请核对标签上的能量，或关闭热量显示后只记食物。', 'labelEnergy');
  }
  const normalized = items.map((x) => ({
    ...x,
    n: x.n.trim() || '包装食品',
    base: +x.base,
    amount: x.amount === '' ? (x.by === x.unit ? packageBase(x) || +x.base : +x.size) : +x.amount,
    energy: x.energy === '' ? '' : +x.energy,
  }));
  const total = Nutrition.totals(normalized);
  const log = {
    id: d.log?.id || nextRecordId(db.logs),
    day: d.day,
    meal: d.meal,
    scan: d.mode,
    items: normalized,
    n: normalized.map((t) => t.n).join('、'),
    qty: 1,
    unit: total.k,
    k: total.k,
    note: d.note.trim(),
  };
  if (d.mode === 'plate' && d.remember && d.look) log.plateLook = d.look;
  if (d.mode === 'plate' && d.dishTitle?.trim()) log.dishTitle = d.dishTitle.trim().slice(0, 50);
  d.saving = true;
  $('saveScan').disabled = true;
  let added = null;
  try {
    if (d.keep && old?.photo) log.photo = old.photo;
    else if (d.photo && d.keep) {
      added = 'image-' + log.id + '-' + Math.random().toString(36).slice(2, 10);
      const small = canvasPhoto(d.photo, 650).toDataURL('image/jpeg', 0.8);
      await photoStore('put', added, small);
      if (draft !== d) {
        photoStore('delete', added).catch(() => {});
        return;
      }
      log.photo = added;
    }
    const failure = saveOnly
      ? saveToShelf(log, d.sourceFood?.savedId)
      : saveLog(log)
        ? ''
        : '未能写入日记。请检查浏览器存储空间，或刷新后再试。';
    if (failure) {
      if (added) photoStore('delete', added).catch(() => {});
      showScanIssue(failure);
      return;
    }
    if (!d.keep) clearUnusedPhoto(old?.photo);
    closeScan();
    if (saveOnly) {
      resetShelf();
      go(4);
      msg(d.sourceFood?.savedId ? '已更新常吃食物' : '已存入常吃，日记没有改变');
      return;
    }
    go(3);
    msg(
      total.k === null && d.mode === 'label'
        ? '已记录食物，能量未估算'
        : d.log
          ? '修改已保存'
          : '已记到日记，下次可在「我的食物」里选',
    );
  } catch {
    if (draft === d) showScanIssue('这台设备无法保存缩略图。取消勾选保留照片后可以只记食物。');
  } finally {
    d.saving = false;
    if (draft === d && $('saveScan')) $('saveScan').disabled = false;
  }
}

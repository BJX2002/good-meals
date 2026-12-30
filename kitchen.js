'use strict';
const key = 'goodmeals-v1';
const all = () => db.user.concat(base);
const get = (id) => all().find((x) => x.id === id);
const val = (id) => $(id).value.trim();
const icon = (id) => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
const pageKeys = ['menu', 'favorites', 'order', 'diary', 'foods', 'prep', 'week', 'basket'];
const meals = ['早餐', '午餐', '晚餐', '加餐'];
const mealDefault = () => {
  const h = new Date().getHours();
  return h < 5 ? '加餐' : h < 11 ? '早餐' : h < 15 ? '午餐' : h < 21 ? '晚餐' : '加餐';
};
let db = {
  user: [],
  reviews: {},
  fav: [],
  basket: {},
  logs: [],
  savedFoods: [],
  energy: {},
  show: false,
};
let page = 0,
  cat = -1,
  q = '',
  timer,
  day = today(),
  storageOK = true,
  previousStore = null;
function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function warn(message = '当前浏览器无法保存数据。本次记录可能在关闭页面后丢失。') {
  $('warn').textContent = message;
  $('warn').hidden = false;
}
function readDB() {
  try {
    previousStore = localStorage.getItem(key);
    if (previousStore !== null) {
      const data = JSON.parse(previousStore);
      if (!data || !['logs', 'user', 'fav'].every((k) => Array.isArray(data[k])))
        throw new Error('invalid data');
      if (data.savedFoods !== undefined && !Array.isArray(data.savedFoods))
        throw new Error('invalid foods');
      Object.assign(db, { savedFoods: [] }, data);
    }
  } catch {
    storageOK = false;
    warn('原有记录暂时无法读取，已暂停写入以保护原数据。请检查浏览器存储权限。');
  }
}
function persist() {
  if (!storageOK) return false;
  try {
    if (localStorage.getItem(key) !== previousStore) {
      warn('另一个页面刚更新了记录。请刷新后再保存，以免覆盖新的内容。');
      return false;
    }
    const data = JSON.stringify(db);
    localStorage.setItem(key, data);
    previousStore = data;
    $('warn').hidden = true;
    return true;
  } catch {
    warn('存储空间不足或浏览器限制了保存。请留出空间，确保允许此站点存储数据。');
    return false;
  }
}
function save() {
  const ok = persist();
  render();
  return ok;
}
function msg(t) {
  clearTimeout(timer);
  $('toast').textContent = t;
  $('toast').hidden = false;
  timer = setTimeout(() => ($('toast').hidden = true), 2800);
}
function pop(title, b) {
  $('modal').innerHTML =
    `<div class="row modal-head"><h2 id="modalTitle">${esc(title)}</h2><button class="icon-btn" type="button" aria-label="关闭" onclick="closePop()">${icon('close')}</button></div>` +
    b;
  $('modal').showModal();
  $('modal').scrollTop = 0;
  for (const el of $('modal').querySelectorAll('label'))
    if (el.nextElementSibling?.id) el.htmlFor = el.nextElementSibling.id;
}
function closePop() {
  if (dishEditor) dishEditor = null;
  $('modal').close();
}
function go(p, updateURL = true) {
  if (p === 7) p = 2; // Old #basket links use the single weekly order too.
  if (p === 4 && page !== 4) resetShelf();
  if (p === 6 && page !== 6) lunchPanel = 'boxes';
  stationFilter = '';
  page = p;
  q = '';
  cat = -1;
  if (updateURL && location.hash !== '#' + pageKeys[p]) {
    try {
      history.pushState(p === 2 && orderMonday ? { orderMonday } : {}, '', '#' + pageKeys[p]);
    } catch {
      location.hash = pageKeys[p];
    }
  }
  render();
  scrollTo(0, 0);
}
function openCameraLink() {
  const mode = location.hash === '#photo' ? 'plate' : location.hash === '#label' ? 'label' : '';
  if (!mode) return;
  // Opening a link must never request camera permission on its own.
  openScan(mode);
}
function startKitchen() {
  readDB();
  $('modal').addEventListener('close', () => {
    if (!$('modal').open) {
      dishEditor = null;
      $('modal').replaceChildren();
    }
  });
  page = Math.max(0, pageKeys.indexOf(location.hash.slice(1)));
  if (page === 7) page = 2;
  window.addEventListener('pageshow', () => {
    if (orderMonday) orderRefreshFromDisk();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && orderMonday) orderRefreshFromDisk();
  });
  window.addEventListener('resize', orderFitPreview);
  render();
  window.addEventListener('hashchange', () => {
    closePop();
    if ($('scanDialog').open) closeScan();
    if (['#order', '#basket'].includes(location.hash)) orderMonday = orderFirstMonday();
    go(Math.max(0, pageKeys.indexOf(location.hash.slice(1))), false);
    openCameraLink();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === null && orderMonday) orderRefreshFromDisk();
    if (e.key?.startsWith(orderKeyPrefix)) {
      orderStorageChanged(e.key);
      return;
    }
    if (e.key !== key && e.key !== null) return;
    if ($('modal').open || $('scanDialog').open) {
      warn('其他页面更新了数据，请先关闭编辑并刷新。');
    } else if (e.newValue !== null) {
      readDB();
      render();
    } else warn('这台设备上的数据已经改变，请刷新页面。');
  });
  initScan();
  openCameraLink();
}
function render() {
  const count = orderSummary(orderGet(orderMonday || orderFirstMonday()).plan).qty;
  $('nav').innerHTML = [
    [0, '菜单', 'food'],
    [1, '收藏', 'heart'],
    [6, '备餐', 'pot'],
    [2, '点菜单', 'basket'],
    [3, '我的日记', 'book'],
  ]
    .map(
      ([i, x, symbol]) =>
        `<button ${page === i || (page === 4 && i === 3) || (page === 5 && i === 6) ? 'class="on" aria-current="page"' : ''} onclick="go(${i})">${icon(symbol)}<span>${x}</span>${i === 2 ? '<em id="ordNavCount"' + (count ? '' : ' hidden') + '>' + count + '</em>' : ''}</button>`,
    )
    .join('');
  $('hero').hidden = page !== 0;
  if (page === 4) return renderShelf();
  if (page === 5) return renderPrep();
  if (page === 6) return renderLunch();
  if (page === 0 && $('foodCount')) {
    const total = foodShelf().length;
    $('foodCount').textContent = total ? ' · ' + total + ' 种' : '';
  }
  if (page === 2) return renderOrderWeek();
  if (page === 3) return diary();
  $('content').innerHTML =
    `<div class="bar menu-bar"><h2>${page ? '我的收藏' : '厨房菜单'}<small id="total"></small></h2>
    <div class="searchbox">${icon('search')}<input type="search" aria-label="搜索菜名或配菜" placeholder="搜菜名或配菜" value="${esc(q)}" oninput="q=this.value;cards()"></div>
    ${prepMenuFilter()}
    <button class="shuffle" onclick="randomDish()">${icon('die')}帮我选一道</button>
    </div>
    <div class="tools" aria-label="菜品筛选">${['全部', ...cats, '自创菜', '已评分'].map((x, i) => `<button aria-pressed="${cat === i - 1}" class="${cat === i - 1 ? 'on' : ''}" onclick="setCategory(${i - 1})">${x}</button>`).join('')}</div>
    ${photoNote(true)}<div id="cards"></div>${page === 0 ? menuBackup() : ''}`;
  cards();
}
function setCategory(next) {
  cat = next;
  const options = document.querySelectorAll('.tools button');
  options.forEach((el, i) => {
    el.classList.toggle('on', i - 1 === cat);
    el.setAttribute('aria-pressed', String(i - 1 === cat));
  });
  options[cat + 1].scrollIntoView({ inline: 'nearest', block: 'nearest' });
  cards();
}
function matches() {
  const search = q
    .trim()
    .toLowerCase()
    .replace(/打[拋泡]/g, '打抛');
  return all().filter(
    (d) =>
      (!page || db.fav.includes(d.id)) &&
      (!stationFilter || prepMethod(d)?.station === stationFilter) &&
      (cat === -1 ||
        cat === d.c ||
        (cat === 4 && d.id === 'F01') ||
        (cat === 6 && d.id.startsWith('U')) ||
        (cat === 7 && db.reviews[d.id]?.score)) &&
      [d.n, d.a, d.id, d.note || '', MealLibrary[d.id]?.a || '', stations[prepMethod(d)?.station] || '']
        .join(' ')
        .toLowerCase()
        .replaceAll('西兰', '西蓝')
        .includes(search.replaceAll('西兰', '西蓝')),
  );
}
function randomDish() {
  const m = matches();
  if (!m.length) return msg('当前没有可选的菜，换个分类试试');
  detail(m[Math.floor(Math.random() * m.length)].id);
}
function cards() {
  const m = matches();
  const counts = orderSummary(orderGet(orderMonday || orderFirstMonday()).plan).counts;
  $('total').textContent = m.length + ' 道';
  const featured = ['C01', 'P01', 'C06', 'C03', 'F04', 'C04', 'B02', 'C02', 'C05'];
  const pics = featured
    .map((id) => m.find((d) => d.id === id))
    .filter(Boolean)
    .slice(0, 4);
  const other = m.filter((d) => !pics.includes(d));
  $('cards').innerHTML =
    (m.length
      ? `<div class="${compactMenu ? 'list' : 'grid'}">${pics
          .concat(other)
          .map((d, i) => card(d, !compactMenu, i < 4, counts))
          .join('')}</div>`
      : '') +
    (!m.length
      ? `<div class="empty"><p>${q ? '没找到这道菜，试试其他名字。' : page ? '还没有收藏。点一下爱心，喜欢的菜就会保存在这里。' : cat === 6 ? '把你的拿手菜也加到菜单吧。' : cat === 7 ? '给尝过的菜打个分，下次复热时就有参考了。' : '这个分类里还没有菜。'}</p><button class="on" onclick="${cat === 6 ? 'edit()' : 'go(0)'}">${cat === 6 ? '添加新菜' : '查看全部菜品'}</button></div>`
      : '');
  loadDishPhotos();
}
function card(d, pic, eager = false, counts) {
  const id = d.id,
    r = db.reviews[id]?.score,
    l = db.fav.includes(id),
    b = counts?.get(id);
  const heart = `<button class="fav icon-btn ${l ? 'love' : ''}" aria-pressed="${l}" aria-label="收藏${esc(d.n)}" onclick="favorite('${id}')">${icon('heart')}</button>`;
  const addBtn = `<button class="plus icon-btn ${b ? 'pick' : ''}" aria-label="给${esc(d.n)}选日期" onclick="orderFromMenu('${id}')">${b || icon('plus')}</button>`;
  const how = stationFilter && prepMethod(d);
  const title = `<div class="dish-copy"><button class="name" onclick="detail('${id}')">${esc(d.n)}</button><small>${how ? how.method + ' · 约 ' + (validPrepMinutes(db.prep?.minutes?.[id]) ? db.prep.minutes[id] : how.minutes) + ' 分钟' : dishCaption(d)}${r ? ' · ★ ' + r + '/10' : ''}</small></div>`;
  return pic
    ? `<article class="card">${heart}${dishPicture(d, 'tile', eager)}<div class="body row">${title}${addBtn}</div></article>`
    : `<article class="line">${dishPicture(d, 'thumb', eager)}${title}<span class="tag">${cats[d.c]}</span>${heart}${addBtn}</article>`;
}
function favorite(id) {
  db.fav = db.fav.includes(id) ? db.fav.filter((x) => x !== id) : [id, ...db.fav];
  persist();
  cards();
}

function switchEnergy() {
  db.show = !db.show;
  persist();
  render();
}
function eyeButton(code = 'switchEnergy()') {
  return `<button type="button" class="eye" onclick="${code}" aria-pressed="${db.show}">${icon(db.show ? 'eye' : 'hidden')}${db.show ? '隐藏热量' : '显示热量'}</button>`;
}
function whenFields(x = {}) {
  const selected = x.meal || mealDefault();
  return `<div class="when"><input type="date" aria-label="记录日期" id="when" value="${esc(x.day || (page === 3 ? day : today()))}" required><select aria-label="餐次" id="meal">${meals.map((a) => `<option ${a === selected ? 'selected' : ''}>${a}</option>`).join('')}</select></div>`;
}
function changeDay(delta) {
  const date = new Date(day + 'T12:00:00');
  date.setDate(date.getDate() + delta);
  day = new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  diary();
}
function itemText(item) {
  return (
    (item.n || '未命名') + ' ' + Nutrition.round(item.amount) + ' ' + (Nutrition.units[item.unit] || '')
  );
}
function diary() {
  const logs = db.logs.filter((x) => x.day === day);
  const total = logs.reduce((s, x) => s + (x.k || 0), 0),
    missing = logs.filter((x) => x.k == null).length;
  $('content').innerHTML = `<div class="bar diary-head"><h2>我的日记</h2>${eyeButton()}</div>
  <div class="journal-tools">
    <div class="dates"><button aria-label="前一天" class="icon-btn" onclick="changeDay(-1)">${icon('prev')}</button><input aria-label="查看日期" type="date" value="${day}" onchange="day=this.value||today();diary()"><button aria-label="后一天" class="icon-btn" onclick="changeDay(1)">${icon('next')}</button>
    ${day !== today() ? '<button class="today" onclick="day=today();diary()">今天</button>' : ''}</div>
    <div class="journal-actions"><button class="dark" onclick="openScan('plate')">${icon('camera')}拍饭菜</button><button class="sun" onclick="openScan('label')">${icon('scan')}扫营养表</button><button class="on" onclick="record()">${icon('pen')}手动记</button></div>
  </div>
  ${shelfLink()}
  <div class="daily"><b>${day === today() ? '今天' : '当天'}记录 · ${logs.length} 条</b>${db.show && logs.length ? `<span>${missing === logs.length ? '暂无热量数据' : (missing ? '已估算部分合计' : '合计') + '约 ' + Math.round(total) + ' 千卡'}${missing ? ' · ' + missing + ' 条未估算' : ''}</span>` : ''}</div>
  ${
    logs
      .map(
        (x) => `<article class="box entry">
    ${x.photo ? `<button class="thumb" aria-label="放大记录照片" data-photo="${esc(x.photo)}">${icon('image')}</button>` : `<span class="thumb no-pic">${icon(x.scan === 'label' ? 'scan' : 'food')}</span>`}
    <div class="log-body"><small>${esc(x.meal)}${x.scan === 'label' ? ' · 营养表' : x.scan === 'plate' ? ' · 饭菜记录' : ''}</small>
    <h3>${esc(x.dishTitle || (x.items?.length > 1 ? x.items[0].n + ' 等 ' + x.items.length + ' 种食物' : x.n))}</h3>
    <div class="detail-line">${x.items?.length > 1 ? esc(x.items.map(itemText).join(' · ')) : x.items ? esc((x.dishTitle && x.dishTitle !== x.items[0].n ? x.items[0].n + ' · ' : '') + portionText(x.items[0])) : esc(x.qty) + ' 份'} ${db.show ? `<span>${shownEnergy(x.k ?? null)}</span>` : ''}</div>
    ${x.note ? `<p class="muted memo">${esc(x.note)}</p>` : ''}</div>
    <button class="link edit-log" aria-label="编辑${esc(x.n)}" onclick="editLog(${Number(x.id)})">${icon('pen')}编辑</button>
  </article>`,
      )
      .join('') ||
    `<div class="empty journal-empty"><img src="bowl.svg" width="55" alt=""><h3>这一天还没记餐</h3><p>拍张照，或者写下喜欢这顿饭的理由。</p></div>`
  }
  <div class="muted private">${icon('lock')}使用同一浏览器的人也能查看这些记录。日记不会出现在点菜单里。</div>`;
  showThumbnails();
}
function editLog(id) {
  const log = db.logs.find((l) => l.id === id);
  if (log?.scan) openScan(log.scan, log);
  else record('', id);
}
function saveLog(log) {
  const previous = db.logs;
  db.logs = [log, ...db.logs.filter((x) => x.id !== log.id)];
  if (!persist()) {
    db.logs = previous;
    return false;
  }
  day = log.day;
  return true;
}
function removeLog(id) {
  const item = db.logs.find((l) => l.id === id);
  if (!item || !confirm('删除这条日记和它的拍照提醒？单独存为常吃的食物和缩略图会保留。')) return;
  const previous = db.logs;
  db.logs = previous.filter((x) => x.id !== id);
  if (!persist()) {
    db.logs = previous;
    alert('删除失败，请检查存储设置或刷新后再试。');
    return;
  }
  clearUnusedPhoto(item.photo);
  closePop();
  closeScan();
  render();
  msg('记录已删除');
}
function about() {
  pop(
    '估算与隐私说明',
    `<div class="about">
    <h3>照片留在哪里？</h3><p>本机识别在设备上运行。${window.OfflineData ? '模型已内置，无需联网。' : '首次在本机识别时浏览器会自动加载并缓存模型，无需安装应用。'}${visionPrivacy()}保存日记或常吃食物时可以选择保留一张小图，原图不会保存。</p>
    <p>「我的食物」自动整理吃过的饭菜和零食。单独存为常吃的食物会保留名称、份量、营养数据和你选中的缩略图。删除日记不会删除常吃，移除常吃也不影响已有日记。</p>
    <p>日记、收藏、评价和热量偏好只在当前浏览器中。共用浏览器的人也能看到。清除网站数据、使用无痕窗口、换设备或移动离线文件可能导致记录丢失。</p>
    <p>勾选拍照提醒后，会随本次保存的日记或常吃食物在本机保留用于比对的照片特征。相似照片只会提示，由你决定是否采用。编辑时取消勾选并保存，或删除对应记录，就会移除这组特征。</p>
    <h3>菜品和配菜</h3><p>菜单图片仅供参考，搭配建议可根据当天的食材调整，也可能使用冷冻蔬菜。自创菜的照片仅在当前浏览器保存，导出菜单时不包含照片。</p>
    <h3>热量怎么来的？</h3>
    <p>单张照片不能直接称重。食物名称来自图像匹配，克数按常见份量预填。按实际吃下的可食部分调整，留意生熟、骨头、酱料和用油。组合菜采用示例配方，可能使用相近食材替代。</p>
    <p>营养表由文字识别读取，需核对标示单位、食用份量和小数点。按 1 千卡 = 4.184 千焦换算，优先使用标签已标出的千卡数。数值仅供日常记录参考。</p>
    <p>热量初始隐藏，可在日记或核对页切换。只分享菜单或点菜时不会包含日记、照片、热量或评价。</p>
    <details><summary>数据和模型来源</summary><p>参考 <a href="https://fdc.nal.usda.gov/download-datasets/" target="_blank" rel="noreferrer">USDA FoodData Central</a> 的 SR Legacy 和 FNDDS 2021–2023 数据，常见份量由本应用举例。<a href="https://www.cfs.gov.hk/tc_chi/faq/faq_14.html" target="_blank" rel="noreferrer">怎样看营养标签</a></p>
    <p>图像匹配使用 TinyCLIP，文字识别使用 PP-OCRv4 和 RapidOCR 的转换模型，均通过 ONNX Runtime Web 在设备上运行。</p><a href="${window.OfflineData?.notices() || 'notices.txt'}" target="_blank" rel="noopener">开源许可与致谢</a></details></div>`,
  );
}

for(const dialog of document.querySelectorAll('dialog')){
  if(typeof dialog.showModal==='function')continue;
  dialog.classList.add('legacy-modal');
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.showModal=function(){
    dialog.setAttribute('open','');
    dialog.open=true;document.body.classList.add('legacy-lock');
  };
  dialog.close=function(){
    if(!dialog.hasAttribute('open'))return;
    dialog.removeAttribute('open');dialog.open=false;
    if(!document.querySelector('dialog[open]'))document.body.classList.remove('legacy-lock');
    if(typeof dialog.onclose==='function')dialog.onclose();
  };
}

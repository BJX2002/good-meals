'use strict';
// One suggested station per dish. Minutes are editable planning estimates from
// prepared ingredients, not doneness instructions. Each row occupies one device.
const stations = { rice: '电饭煲', air: '空气炸锅', hob: '电磁炉' };
const stationIds = Object.keys(stations);
const prepRoles = { rice: '主食', veg: '配菜', main: '主菜' };
const prepBook = new Map();
function prepGroup(station, role, rows) {
  for (const row of rows.trim().split('\n')) {
    const [id, time, method, tip] = row.trim().split(' ');
    if (prepBook.has(id)) throw Error('Repeated dish in prep menu');
    prepBook.set(id, { station, role, minutes: Number(time), method, tip });
  }
}

prepGroup(
  'rice',
  'rice',
  `
R01 35 煮饭 淘好米，按自家电饭煲的刻度加水煮饭。
R02 50 杂粮饭 杂粮按包装提前浸泡，和米一起煮。
R03 60 杂粮饭 提前泡好糙米，再和白米一起下锅。
R08 45 焖饭 番茄放在米上，焖好再拌匀。
R10 40 焖饭 把调好味的米和蔬菜铺平，煮好再翻松。`,
);
prepGroup(
  'air',
  'veg',
  `
V04 20 烤 南瓜切成厚薄相近的块，单层铺开，中途翻面。
V07 20 烤 抱子甘蓝对半切，拌少许油，摊开烤。
V10 20 烤 花椰菜分成小朵，沥干水分，烤到边缘微黄。
V15 25 烤 红薯切成大小相近的块，分散铺开，中途翻动。
V12 10 烤 藕片擦干后薄薄拌油，快出锅时撒孜然。
V17 8 烤 芦笋按粗细分开，稍晚再放细的那一把。`,
);
prepGroup(
  'air',
  'main',
  `
C07 20 烤 鸡腿肉切成大小相近的块，铺平烤，中途翻面。
C10 30 烤 鸡腿分开摆放，中途翻面，检查最厚处。
C14 20 烤 鸡排拍至厚薄均匀，烤好后再挤柠檬汁。
B08 12 烤 牛肉片分开摊薄，分批烤，防止酱汁焦掉。
B15 18 烤 肉饼压成相近的厚度，翻面后检查中心。
P07 18 烤 猪扒铺平，中途翻面，黑椒汁另拌。
P12 18 烤 肉饼做成薄片，平放入篮，检查中心。
F05 15 烤 鱼块沥去多余酱汁，分开铺放，留意表面上色。`,
);
prepGroup(
  'hob',
  'main',
  `
C01 20 煎烧 鸡皮朝下煎出油，再倒入照烧汁收浓。
C02 45 卤 让鸡腿浸在卤汁里，煮开后调小火慢卤。
C03 40 炖 鸡块先炖，土豆稍后下锅，彩椒最后放。
C04 25 炒 鸡块先煸香，拨到一边，再炒香辣椒。
C05 35 炖 鸡肉和根茎菜先煮软，最后放咖喱块拌匀。
C06 18 煎 先煎鸡肉，再用同一口锅温热卷饼。已有面饼，可少配饭。
C08 20 炒 先煎鸡肉，再拌入辣酱，收汁时多翻动。
C09 15 炒 鸡肉分批炒，最后和彩椒、黑椒汁一起翻匀。
C11 35 焖 鸡块先煎香，加香菇和酱汁焖，最后开盖收汁。
C12 30 焖 姜片和鸡块先煸香，焖至收汁再放九层塔。
C13 15 炒 鸡丁先滑炒，倒入碗汁，最后再放花生。
C15 35 炖 鸡块先煎香，加番茄酱汁小火炖，最后调浓度。
C16 22 蒸 鸡块和香菇摊在浅盘里，水开后放入蒸架。
C17 22 蒸 鸡块拌匀豆豉，铺成薄层，架在水面上蒸。
C18 18 炒 鸡丁先煸炒，最后加入藕丁和调味料。
B01 100 炖 牛肋条先炖，白萝卜后下，留意锅里水量。
B02 90 炖 番茄先炒出汁，放入牛肋条小火慢炖，留意水量。
B03 90 炖 牛肉炖到软再放配菜，咖喱块最后化开。
B04 15 炒 牛肉粒分批煎香，最后加黑椒汁快炒。
B05 12 炒 牛肉片分批快炒，临出锅加入孜然。
B06 110 卤 牛腱小火慢卤，留意水量，出锅后再切片。
B07 15 煮 这锅只做肥牛浇头，直接搭配电饭煲里的饭。
B09 25 烩 番茄先熬出汁，放入牛肉丸煮透。
B10 20 烧 先把牛肉末炒散，放入豆腐轻推，最后勾芡。
B11 35 炖 牛肉末炒散后加番茄和熟红腰豆，慢慢收浓。
B12 45 熬 把肉末炒散，拌入番茄，小火熬到方便分装。
B13 15 炒 牛肉末炒至松散，加酱料拌匀，最后放罗勒。
B14 15 炒 牛肉先快炒，加入调好的沙茶汁一起翻匀。
P01 70 卤 这锅只做卤肉，出锅浇在电饭煲煮好的饭上。
P02 15 炒 这锅只炒打抛肉末，主食用电饭煲里的饭。
P03 15 炒 先调好鱼香汁，肉丝和配菜快炒后沿锅边淋入。
P04 15 炒 肉丝炒散后裹上甜面酱，收汁出锅。
P05 20 炒 四季豆先彻底炒熟，再与熟肉末拌炒。
P06 40 蒸 排骨摊开上蒸架，留意锅中水量。
P08 100 蒸 用备好的扣肉和梅菜装碗蒸，留意锅中水量。
P09 15 煎烧 肉片分批煎，加入生姜酱汁翻匀。
P10 25 烧 先煸肉末和茄子，加少量水焖软后收汁。
P11 15 炒 肉丝炒散后下香干，最后加芹菜。
P13 25 蒸 肉饼尽量摊平，香菇铺在上面，蒸好检查中心。
P14 50 烧 肉丸先煎至定形，再加汁小火烧透。
F04 15 煎烧 鱼块先煎，再沿锅边淋入照烧汁。
F06 20 煮 先熬番茄汤，鱼片分开滑入，少翻动。
F07 10 炒 先炒熟虾仁，再加蛋液，轻推成块。
F08 15 炒 先把西蓝花焯好捞出，再炒虾仁，最后合炒。
F09 20 煮 咖喱汁先煮好，再铺入鱼柳煮透。
F10 18 煮 先煮红咖喱和配菜，虾最后放入。
F11 25 煮 先煮面捞出，再用同一口锅做番茄金枪鱼酱。已有意面。
F12 15 煎 鱼皮擦干后先煎带皮的一面，再翻面煎透。
X01 25 煎烧 肉饼两面煎香，盖盖焖熟，最后收浓酱汁。
X02 35 炖 番茄与香料先炒香，再放入腌好的鸡块慢炖。`,
);
prepGroup(
  'hob',
  'veg',
  `
F01 8 炒 鲮鱼和豆豉先炒香，油麦菜临开饭再下。
F02 18 炒 四季豆先炒透，再放豆豉鲮鱼拌匀。
F03 12 炒 先焯西蓝花，再和豆豉鲮鱼快炒。
V01 8 炒 西蓝花切成小朵，先焯再加黑椒炒匀。
V02 12 炒 四季豆分批炒透，按实际熟度延长时间。
V03 6 煮 毛豆仁按包装要求煮熟，沥水后拌少许盐。
V05 12 煎 杏鲍菇切成厚片，平铺煎至两面上色。
V06 8 焯拌 菠菜焯熟后沥干，再拌芝麻酱。
V08 8 炒 先放胡萝卜，再加玉米和青豆。冷冻杂蔬按包装说明处理。
V09 12 炒 蘑菇分批炒去水分，出锅前加黑椒。
V11 10 烧 香菇炒香，加蚝油和少量水焖透。
V13 8 炒 先炒胡萝卜，再放泡发洗净的木耳炒熟。
V14 15 烩 番茄先炒出汁，蔬菜按耐煮程度依次放入。
V16 10 炒 毛豆先煮熟，再与香干一起翻炒。
X03 12 煎炒 杏鲍菇先干煎，再放入豆豉鲮鱼。
X04 10 炒 芥蓝梗切薄片，和豆豉鲮鱼快炒。`,
);
prepGroup(
  'air',
  'rice',
  `
R06 45 烤 红薯大小尽量一致，按个头调整时间，也可留作另一餐的主食。`,
);
prepGroup(
  'hob',
  'rice',
  `
R04 15 煮 螺旋面按包装时间煮，捞出拌酱，可单独分装。
R05 5 热饼 用平底锅把现成卷饼两面加热，临吃再卷。
R07 30 煮 土豆切成小块煮软，沥干趁热压泥。
R09 12 炒 另用备好的熟米饭来炒，这一锅不用等电饭煲。
X05 15 炒 用备好的熟米饭炒散，再加豆豉鲮鱼和熟毛豆。`,
);

// Rice, air fryer, induction. Alternate slow braises, quick dishes and roasted mains.
const prepSets = [
  ['R02', 'V04', 'B02'],
  ['R01', 'C10', 'V09'],
  ['R03', 'V10', 'C02'],
  ['R01', 'V07', 'P06'],
  ['R02', 'F05', 'V13'],
  ['R01', 'V12', 'C13'],
  ['R03', 'V17', 'B03'],
  ['R08', 'V10', 'C16'],
  ['R02', 'B15', 'V06'],
  ['R10', 'V04', 'B11'],
  ['R01', 'V07', 'F06'],
  ['R02', 'C14', 'V08'],
  ['R01', 'V10', 'P01'],
  ['R03', 'P12', 'V01'],
  ['R01', 'V17', 'P13'],
  ['R02', 'V04', 'C17'],
];
let stationFilter = '';
const validPrepMinutes = (n) => Number.isInteger(n) && n >= 1 && n <= 360;
function prepMethod(d) {
  if (!d) return null;
  if (prepBook.has(d.id)) return prepBook.get(d.id);
  if (!/^U\d+(?:x\d+)?$/.test(d.id) || !stationIds.includes(d.station)) return null;
  return {
    station: d.station,
    role: d.c === 4 ? 'veg' : d.c === 5 ? 'rice' : 'main',
    minutes: validPrepMinutes(d.minutes) ? d.minutes : 30,
    method: '自创菜',
    tip: '按自己保存的做法准备，可点菜名查看笔记。',
  };
}
function prepState() {
  const stored = db.prep;
  const pair = Number.isInteger(stored?.pair) && prepSets[stored.pair] ? stored.pair : 0;
  const minutes = {};
  for (const [id, v] of Object.entries(stored?.minutes || {})) {
    if (validPrepMinutes(v) && prepMethod(get(id))) minutes[id] = v;
  }
  const picks = {};
  for (const [i, key] of stationIds.entries()) {
    const id = stored?.picks?.[key];
    picks[key] = prepMethod(get(id))?.station === key ? id : prepSets[pair][i];
  }
  return {
    picks,
    pair,
    minutes,
    last: stationIds.includes(stored?.last) ? stored.last : '',
    serial: stored?.serial === true,
    dinner:
      typeof stored?.dinner === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(stored.dinner)
        ? stored.dinner
        : '',
  };
}
function prepJobs(plan = prepState()) {
  return stationIds.map((key, order) => {
    const dish = get(plan.picks[key]),
      method = prepMethod(dish);
    return { ...method, order, dish, minutes: plan.minutes[dish.id] ?? method.minutes };
  });
}
function prepTimeline(plan = prepState()) {
  // Time zero is the first start, after the ingredients have been prepared.
  // Leave a few minutes between starts so one cook can handle them all.
  const jobs = prepJobs(plan).sort((a, b) => b.minutes - a.minutes || a.order - b.order);
  let total = 0;
  if (plan.serial) {
    for (const job of jobs) {
      job.start = total;
      total += job.minutes;
    }
  } else {
    for (let i = jobs.length - 1; i >= 0; i--) {
      const job = jobs[i];
      total = Math.max(job.minutes, i === jobs.length - 1 ? 0 : total + 3);
      job.lead = total;
    }
    for (const job of jobs) job.start = total - job.lead;
  }
  for (const job of jobs) job.finish = job.start + job.minutes;
  return { total, jobs };
}
function prepClock(time, lead) {
  const [h, m] = time.split(':').map(Number);
  const minutes = h * 60 + m - lead,
    wrapped = (minutes + 1440) % 1440;
  const pad = (x) => String(x).padStart(2, '0');
  return (minutes < 0 ? '前一天 ' : '') + pad(Math.floor(wrapped / 60)) + ':' + pad(wrapped % 60);
}
function prepTime(plan, total, start) {
  return plan.dinner ? prepClock(plan.dinner, total - start) : start ? '第 ' + start + ' 分钟' : '先开工';
}
function prepSave(plan, feedback = '') {
  const old = db.prep;
  db.prep = plan;
  const saved = persist();
  if (!saved && storageOK && localStorageChanged()) db.prep = old;
  if (page === 5) renderPrep();
  if (saved && feedback) msg(feedback);
  return saved;
}
function localStorageChanged() {
  try {
    return localStorage.getItem(key) !== previousStore;
  } catch {
    return false;
  }
}
function nextPrepSet() {
  const plan = prepState();
  plan.last = '';
  do {
    plan.pair = (plan.pair + 1) % prepSets.length;
  } while (stationIds.every((key, i) => plan.picks[key] === prepSets[plan.pair][i]));
  stationIds.forEach((key, i) => {
    plan.picks[key] = prepSets[plan.pair][i];
  });
  prepSave(plan);
}
function choosePrepDish(id) {
  const plan = prepState(),
    method = prepMethod(get(id));
  if (!method) return;
  if (plan.picks[method.station] === id) {
    closePop();
    if (page !== 5) go(5);
    return;
  }
  plan.picks[method.station] = id;
  plan.last = method.station;
  closePop();
  prepSave(plan);
  if (page !== 5) go(5);
}
function setPrepSerial(serial) {
  const plan = prepState();
  plan.serial = !!serial;
  prepSave(plan);
}
function prepClockForm() {
  const plan = prepState();
  pop(
    '调整开工时间',
    `<form onsubmit="event.preventDefault();savePrepTime()">
    <label for="prepDinner">希望几点开饭 <small>选填</small></label>
    <div class="row prep-time-field"><input id="prepDinner" type="time" value="${plan.dinner}"><button type="button" class="on" onclick="$('prepDinner').value=''">清空</button></div>
    <p class="prep-help">留空就按开工后的分钟数显示。用时会按每道菜保存在本机。</p>
    ${prepJobs(plan)
      .map(
        (j) =>
          `<label for="length-${j.station}">${stations[j.station]} · ${esc(j.dish.n)}</label><div class="prep-number"><input id="length-${j.station}" type="number" inputmode="numeric" required min="1" max="360" step="1" value="${j.minutes}"><span>分钟</span></div>`,
      )
      .join('')}
    <p class="prep-help">从备好食材开始算。用时要包含预热、翻面和分批制作。</p>
    <p id="prepError" role="alert" class="warn"></p>
    <div class="row"><button type="button" class="on" onclick="resetPrepTimes()">恢复参考用时</button><button class="dark" type="submit">更新顺序</button></div>
  </form>`,
  );
}
function resetPrepTimes() {
  for (const j of prepJobs()) $('length-' + j.station).value = prepMethod(j.dish).minutes;
}
function savePrepTime() {
  const plan = prepState();
  const dinner = val('prepDinner');
  if (dinner && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dinner)) {
    $('prepError').textContent = '请用 24 小时格式填写，例如 18:30。';
    return;
  }
  for (const j of prepJobs(plan)) {
    const time = Number(val('length-' + j.station));
    if (!validPrepMinutes(time)) {
      $('prepError').textContent = '请填写 1 到 360 之间的整分钟数。';
      return;
    }
    if (time === prepMethod(j.dish).minutes) delete plan.minutes[j.dish.id];
    else plan.minutes[j.dish.id] = time;
  }
  plan.dinner = dinner;
  closePop();
  prepSave(plan, '已更新开工顺序');
}

function prepMenuFilter() {
  return `<select id="prepFilter" aria-label="按厨具筛选" onchange="stationFilter=this.value;cards()">
    <option value="">全部厨具</option>${stationIds.map((k) => `<option value="${k}" ${k === stationFilter ? 'selected' : ''}>${stations[k]}</option>`).join('')}
    </select>`;
}
function prepInfo(d) {
  if (page === 6) return lunchDishInfo(d);
  const how = prepMethod(d);
  if (!how) return '';
  const plan = prepState();
  const time = plan.minutes[d.id] || how.minutes;
  return `<div class="prep-info" data-pan="${how.station}">
    <div class="prep-kicker">${icon(how.station)}建议用${stations[how.station]} · ${how.method} · 约 ${time} 分钟</div>
    <p>${esc(how.tip)}</p>
    <button class="on" onclick="choosePrepDish('${d.id}')">${plan.picks[how.station] === d.id ? '查看备餐计划' : '安排到' + stations[how.station]}${icon('next')}</button></div>`;
}
function prepEdit(d) {
  return `<div class="prep-edit"><div><label for="stationEdit">建议厨具 <small>选填</small></label><select id="stationEdit" onchange="$('prepDuration').disabled=!this.value">
    <option value="">暂不指定</option>${stationIds.map((k) => `<option value="${k}" ${d.station === k ? 'selected' : ''}>${stations[k]}</option>`).join('')}</select></div>
    <div><label for="prepDuration">用时（分钟）</label><input id="prepDuration" type="number" inputmode="numeric" min="1" max="360" step="1" placeholder="默认 30" value="${validPrepMinutes(d.minutes) ? d.minutes : ''}" ${d.station ? '' : 'disabled'}></div></div>`;
}
function prepEditValue() {
  const station = $('stationEdit')?.value;
  if (!stationIds.includes(station)) return {};
  const minutes = Number($('prepDuration')?.value);
  return { station, minutes: validPrepMinutes(minutes) ? minutes : 30 };
}
function prepPreferred(key, plan) {
  if (key === 'rice') return 'rice';
  const other = prepMethod(get(plan.picks[key === 'air' ? 'hob' : 'air']));
  return other?.role === 'main' ? 'veg' : 'main';
}
function prepOptions(station, text = '', role = '', plan = prepState()) {
  const term = foodNameKey(text);
  const desired = prepPreferred(station, plan);
  const weight = (d) =>
    (db.basket[d.id] ? 16 : 0) +
    (db.fav.includes(d.id) ? 8 : 0) +
    (prepMethod(d).role === desired ? 4 : 0) +
    (d.f >= 4 ? 2 : 0);
  return all()
    .filter((d) => {
      const m = prepMethod(d);
      return (
        m?.station === station &&
        (!role || m.role === role) &&
        (!term || [d.n, d.a, m.method, MealLibrary[d.id]?.a].some((w) => foodNameKey(w).includes(term)))
      );
    })
    .sort((a, b) => weight(b) - weight(a));
}
let prepPicker = null;
function openPrepPicker(station, role = '') {
  if (!stationIds.includes(station)) return;
  const plan = prepState();
  prepPicker = { station, role };
  const complement = station === 'air' ? 'hob' : 'air';
  const companion = get(plan.picks[complement]);
  const types = [...new Set(prepOptions(station).map((d) => prepMethod(d).role))];
  pop(
    '给' + stations[station] + '换菜',
    `<div class="prep-picker">
    <p class="prep-help">${station === 'rice' ? '选一份主食，保留另外两道菜。' : '搭配「' + esc(companion.n) + '」，可以选一道' + prepRoles[prepPreferred(station, plan)] + '。只换这一道。'}</p>
    <input type="search" id="prepQuery" aria-label="搜索可换的菜" placeholder="搜索菜名或做法" oninput="renderPrepOptions()">
    ${
      types.length > 1
        ? `<div class="prep-types" aria-label="按菜品类型筛选">${['', 'main', 'veg', 'rice']
            .filter((r) => !r || types.includes(r))
            .map(
              (r) =>
                `<button data-kind="${r}" aria-pressed="${role === r}" onclick="setPrepType('${r}')">${prepRoles[r] || '全部'}</button>`,
            )
            .join('')}</div>`
        : ''
    }
    <div id="prepOptions"></div><p class="prep-help">图片仅供参考，配菜以当天为准。</p></div>`,
  );
  renderPrepOptions();
}
function setPrepType(role) {
  if (!prepPicker) return;
  prepPicker.role = role;
  for (const btn of $('modal').querySelectorAll('[data-kind]'))
    btn.setAttribute('aria-pressed', String(btn.dataset.kind === role));
  renderPrepOptions();
}
function renderPrepOptions() {
  if (!prepPicker || !$('prepOptions')) return;
  const { station, role } = prepPicker,
    plan = prepState();
  const list = prepOptions(station, val('prepQuery'), role, plan);
  $('prepOptions').innerHTML =
    list
      .map((d) => {
        const how = prepMethod(d);
        const picked = plan.picks[station] === d.id;
        const fav = db.basket[d.id] ? '已点 · ' : db.fav.includes(d.id) ? '收藏 · ' : '';
        return `<button class="prep-option" type="button" aria-pressed="${picked}" onclick="choosePrepDish('${d.id}')">
    ${dishPicture(d, 'option')}<span><b>${esc(d.n)}</b><small>${fav}${prepRoles[how.role]} · ${how.method} · 约 ${plan.minutes[d.id] || how.minutes} 分钟</small></span>${picked ? icon('check') : icon('next')}</button>`;
      })
      .join('') || '<p class="prep-help">这组里没找到，试试换个词或取消分类。</p>';
  $('prepOptions').scrollTop = 0;
  loadDishPhotos($('prepOptions'));
}
function prepBalance(jobs, plan) {
  const air = jobs[1],
    hob = jobs[2];
  if (new Set(jobs.map((j) => j.role)).size === 3) return '';
  const chosen = air.role === 'rice' ? air : hob.role === 'rice' ? hob : plan.last === 'air' ? hob : air;
  const preferred = prepPreferred(chosen.station, plan);
  const message =
    jobs.filter((j) => j.role === 'rice').length > 1
      ? '这组有两份主食，可以一起调整份量。'
      : jobs.filter((j) => j.role === 'main').length > 1
        ? '这组有两道主菜，想搭一份蔬菜吗？'
        : '这组可以再配一道主菜。';
  return `<p class="prep-balance">${message}<button type="button" class="link" onclick="openPrepPicker('${chosen.station}','${preferred}')">${stations[chosen.station]}换${prepRoles[preferred]}${icon('next')}</button></p>`;
}
function prepDishRow(job) {
  const key = job.station,
    d = job.dish;
  return `<div class="prep-row" data-pan="${key}">
    ${dishPicture(d, 'thumb', true)}
    <div class="prep-copy">
    <div class="prep-kicker">${icon(key)}${stations[key]} · ${job.method}</div>
    <button type="button" class="prep-name" onclick="detail('${d.id}')">${esc(d.n)}</button>
    <small>约 ${job.minutes} 分钟${db.basket[d.id] ? ' · 已点' : ''}</small>
    </div>
    <button type="button" class="prep-switch" aria-label="给${stations[key]}换菜" onclick="openPrepPicker('${key}')">${icon('swap')}换菜</button>
    </div>`;
}
function prepLine(job, plan, total) {
  return `<li data-pan="${job.station}">
    <div class="prep-start"><b>${prepTime(plan, total, job.start)}</b><small>${stations[job.station]}</small></div>
    <div class="prep-line"><strong>${esc(job.dish.n)}</strong><p>${esc(job.tip)}</p></div></li>`;
}
function renderPrep() {
  const plan = prepState(),
    jobs = prepJobs(plan),
    { total, jobs: steps } = prepTimeline(plan);
  const timing = plan.dinner
    ? `${prepClock(plan.dinner, total)} 开工 · ${plan.dinner} 开饭`
    : '备好食材后约 ' + total + ' 分钟';
  $('content').innerHTML = `${lunchSwitcher(5)}<div class="prep-page">
    <div class="row prep-title">
      <h2>今天的备餐</h2>
      <button type="button" class="shuffle" onclick="nextPrepSet()">${icon('die')}换一餐</button>
    </div>
    <div class="prep-board">
      <section class="prep-plates" aria-label="本次搭配">
        ${jobs.map(prepDishRow).join('')}
        ${prepBalance(jobs, plan)}
        <p class="prep-foot">${icon('image')}<span>图片仅供参考，配菜以当天为准，也可以用冷冻蔬菜。<br>搭配只保存在本机，不会改动点菜单或日记。</span></p>
      </section>
      <section class="prep-guide" aria-labelledby="prepOrder">
        <div class="row"><h3 id="prepOrder">开工顺序</h3><button type="button" class="prep-adjust" onclick="prepClockForm()">${icon('clock')}调时间</button></div>
        <div class="prep-modes" role="group" aria-label="厨具使用方式">
          <button aria-pressed="${!plan.serial}" onclick="setPrepSerial(false)">一起做</button>
          <button aria-pressed="${plan.serial}" onclick="setPrepSerial(true)">逐个做</button>
        </div>
        <p class="prep-total" role="status">${timing}</p>
        <ol class="prep-steps">${steps.map((j) => prepLine(j, plan, total)).join('')}</ol>
        <p class="prep-end">${icon('check')}${plan.dinner ? '预计 ' + plan.dinner + ' 开饭' : '约 ' + total + ' 分钟后'}，核对熟度再分装</p>
        <div class="prep-help">从食材备好开始估算。用时只供安排开工，肉类请用食品温度计确认熟度。冷冻食材按包装说明烹调。</div>
        <p class="prep-power">${icon('bolt')}<span>每件厨具单独用墙插，别共用插排。先确认线路能承受总功率，不确定就选「逐个做」。</span></p>
      </section>
    </div></div>`;
  loadDishPhotos();
}

'use strict';
let lunchWeek = '',
  lunchPanel = 'boxes',
  lunchEdit = null;
function lunchSwitcher(active) {
  return `<div class="wk-switch" role="group" aria-label="备餐方式">
  <button aria-pressed="${active === 6}" onclick="go(6)">${icon('basket')}一周午餐</button>
  <button aria-pressed="${active === 5}" onclick="go(5)">${icon('pot')}做一餐</button></div>`;
}
function lunchMove(delta) {
  lunchWeek = delta ? lunchShift(lunchWeek, delta * 7) : lunchStart();
  renderLunch();
}
function lunchOpenPanel(key) {
  lunchPanel = key;
  renderLunch();
  scrollTo(0, 0);
}
function lunchUpdate(change, notice = '', close = false) {
  const p = lunchState(lunchWeek);
  change(p);
  if (!lunchSave(lunchWeek, p)) {
    if ($('wkAlert')) {
      $('wkAlert').textContent = '没能保存。请退出编辑，查看页面顶部提示，再重试。';
      $('modal').scrollTop = 0;
    } else msg('没有保存，请检查页面提示后重试');
    return false;
  }
  if (close) closePop();
  renderLunch();
  if (notice) msg(notice);
  return true;
}
function lunchCount(i, count) {
  lunchUpdate((p) =>
    p.days.forEach((day, j) => {
      if (i === -1 || i === j) lunchResize(day, count);
    }),
  );
}
function lunchCheck(prop, i) {
  lunchUpdate((p) => {
    const arr = p[prop],
      stamp = lunchPackedKey(p.days[i]);
    arr[i] = arr[i] === stamp ? '' : stamp;
  });
}
function lunchCookCheck(id) {
  lunchUpdate((p) => {
    const j = lunchCook(p).jobs.find((j) => j.id === id);
    if (j) p.done[id] = p.done[id] ? '' : lunchJobStamp(j);
  });
}
function lunchDone(label, active, call, title) {
  return `<button type="button" class="wk-done" aria-label="${esc(title)}" aria-pressed="${active}" onclick="${call}">${active ? icon('check') : '<i></i>'}${label}</button>`;
}
async function lunchCopyText(kind) {
  const week = kind === 'week';
  const text = week ? lunchPlainText(lunchWeek, lunchState(lunchWeek)) : lunchWishText();
  try {
    await navigator.clipboard.writeText(text);
    msg(week ? '已复制这周的午餐安排' : '已复制想吃的菜，不含份数和备注');
  } catch {
    pop(
      '长按复制',
      `<textarea id="lunchClip" aria-label="复制内容" readonly rows="8">${esc(text)}</textarea>`,
    );
    $('lunchClip').select();
  }
}
function lunchSetSize(p, index) {
  const allWeek = index === -1;
  return `<div class="wk-numbers" role="group" aria-label="${allWeek ? '整周' : lunchDayNames[index]}人数">${[
    2, 3,
  ]
    .map((n) => {
      const who = allWeek ? '整周' : lunchDayNames[index];
      const pressed = allWeek ? p.days.every((d) => d.count === n) : p.days[index].count === n;
      return `<button type="button" aria-label="${who} ${n} 人" aria-pressed="${pressed}" onclick="lunchCount(${index},${n})">${n} 人</button>`;
    })
    .join('')}</div>`;
}
function lunchMini(box) {
  const pics = box.dishes.map(get).filter(Boolean).slice(0, 2);
  return `<span class="wk-pics">${pics.map((d) => dishPicture(d, 'option', true)).join('') || icon('food')}</span>`;
}
function lunchMealLine(g, mixed) {
  const b = g.box,
    names = b.dishes.map((id) => get(id)?.n || '已移除，请换菜');
  const staple =
    b.staple === 'rice'
      ? lunchSpecial[b.dishes[0]]?.[0] === 'rice'
        ? '前晚煮饭'
        : '配米饭'
      : b.staple === 'wrap'
        ? '另备饼皮'
        : '主食自理';
  const second = names.slice(1).join('、');
  return `<span class="wk-meal-line">${lunchMini(b)}<span><strong>${mixed ? g.nums.length + ' 盒 · ' : ''}${esc(names[0])}</strong>
    <span class="wk-sub">${second ? esc(second) + ' · ' : ''}${staple}</span></span></span>`;
}
function lunchDayCard(p, i) {
  const d = p.days[i],
    groups = lunchGroups(d),
    label = lunchDayNames[i];
  const date = lunchShift(lunchWeek, i);
  return `<article class="wk-card wk-day">
    <div class="wk-row"><div class="wk-day-name"><b>${label}</b><span>${lunchMD(date)}</span>${date === today() ? '<em>今天</em>' : ''}</div>${lunchSetSize(p, i)}</div>
    <button type="button" class="wk-edit" aria-label="改${label}的午餐" onclick="lunchDayOpen(${i})"><span>
    ${groups.map((g) => lunchMealLine(g, groups.length > 1)).join('')}</span>
    <span class="wk-edit-link">改搭配${icon('next')}</span></button></article>`;
}
function lunchOverview(p, summary) {
  const mains = summary.list.filter((x) => lunchRole(x.d) === 'main').length;
  const sides = summary.list.filter((x) => lunchRole(x.d) === 'veg').length;
  return `<div class="wk-grid">
    <section class="wk-days" aria-label="五天午餐">
      ${lunchFromPrevious(lunchWeek) ? '<button class="wk-repeat" onclick="lunchRepeat()">沿用上周的搭配和人数 ' + icon('next') + '</button>' : ''}
      <div class="wk-row wk-size"><b>整周人数</b>${lunchSetSize(p, -1)}</div>
      ${p.days.map((_, i) => lunchDayCard(p, i)).join('')}
      <p class="wk-help wk-with">${icon('image')}<span>图片仅供参考。配菜以当天为准，也可以用冷冻蔬菜。</span></p>
    </section>
    <aside class="wk-side">
      <section class="wk-card wk-list">
        <div class="wk-row"><h3>每道做几份</h3><button class="on wk-btn" onclick="lunchMenuOpen()">${icon('swap')}重选菜</button></div>
        <p class="wk-help">${mains} 种主菜 · ${sides} 种配菜，相同的菜合在一起做。</p>
        ${summary.list.map((x) => `<div class="wk-tally"><div>${x.d ? dishPicture(x.d, 'thumb') : icon('food')}<span>${x.d ? esc(lunchJobName(x.d)) : '菜已移除，请换菜'}</span></div><b>${x.count} 份</b></div>`).join('')}
        <button class="dark wk-wide" onclick="lunchOpenPanel('cook')">看周末开工顺序${icon('next')}</button>
      </section>
      <section class="wk-card wk-share"><h3>这周吃什么</h3>
        <p class="wk-help">朋友用「点菜单」把想吃的菜发给你。你定好搭配，再把五天的菜单复制给大家。</p>
        <div class="wk-row"><button class="on wk-btn" onclick="lunchCopyText('week')">复制五天菜单</button><button class="link wk-btn" onclick="go(2)">去点菜${icon('next')}</button></div>
      </section>
    </aside>
    </div>`;
}
function lunchTargets(job) {
  return job.days
    .map((qty, i) => (qty ? lunchDayNames[i] + ' × ' + qty : ''))
    .filter(Boolean)
    .join('　');
}
function lunchDishInfo(d) {
  const j = lunchCook(lunchState(lunchWeek)).jobs.find((job) => job.id === d.id);
  if (!j) return '';
  return `<div class="prep-info" data-pan="${j.station}">
    <div class="prep-kicker">${icon(j.station)}本周用${stations[j.station]} · ${j.count} 份 · ${j.loads} 批</div>
    <p>${esc(j.tip)}每批约 ${j.minutes} 分钟，按实际熟度调整。</p>
    <p>${lunchTargets(j)}</p></div>`;
}
function lunchCookRow(p, j) {
  const title = lunchJobName(j.d),
    done = p.done[j.id] === lunchJobStamp(j);
  return `<li class="wk-job" data-pan="${j.station}">
    <div class="wk-row"><div class="wk-with wk-cook-time"><b>${lunchWhen(p, j.start)}</b><span>${icon(j.station)}${stations[j.station]}</span></div>
    ${lunchDone(done ? '已做好' : '做好了', done, `lunchCookCheck('${j.id}')`, title + '做好了')}</div>
    <div class="wk-with wk-job-content">${dishPicture(j.d, 'thumb')}<div>
      <b>${esc(title)} · ${j.count} 份</b><p>${j.loads} 批 × 约 ${j.minutes} 分钟${j.loads > 1 ? ' · 每批 ' + j.split.join(' + ') + ' 份' : ''}</p>
      <small>${lunchTargets(j)}</small></div></div><p class="wk-help">${esc(j.tip)}</p></li>`;
}
function lunchPrepNotes() {
  return `<details class="wk-note"><summary>分装、冷冻和加热提醒</summary>
    <p>每道菜出锅就分浅盒，尽快冷却，2 小时内冷藏或冷冻。计划 48 小时内吃的熟菜可以冷藏，晚些吃的及时冷冻。若周六提前做，周一的菜也要留意时间。</p>
    <p>在冰箱冷藏室解冻，厚盒要多留时间。完全解冻后 24 小时内吃完。前一晚煮的米饭尽量在 1 小时内快速冷却并冷藏，24 小时内吃完。彻底加热到中心滚烫，只复热一次。</p>
    <p><a href="https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely" target="_blank" rel="noreferrer">英国食品标准局 · 冷藏冷冻</a> · <a href="https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker" target="_blank" rel="noreferrer">米饭处理</a> · <a href="https://www.cfs.gov.hk/sc_chi/consumer_zone/safefood_all/five_keys_apply_leftovers.html" target="_blank" rel="noreferrer">食物安全中心 · 复热</a></p></details>`;
}

function lunchCookView(p, summary) {
  const { jobs, total, missing, selected, batches } = lunchCook(p, summary);
  const done = jobs.filter((j) => p.done[j.id] === lunchJobStamp(j)).length;
  const rice = selected
    ? '电饭煲做' + esc(lunchJobName(get(selected)))
    : p.riceJob === 'off'
      ? '周末电饭煲休息'
      : '这组菜不需要电饭煲';
  return `<div class="wk-grid wk-cook">
    <section class="wk-card wk-list"><div class="wk-row"><h3>周末开工</h3><button class="on wk-btn" onclick="lunchCookForm()">${icon('clock')}调批量和时间</button></div>
    <div role="group" aria-label="周末使用方式" class="prep-modes">
    <button aria-pressed="${!p.serial}" onclick="lunchSerial(false)">一起做</button><button aria-pressed="${p.serial}" onclick="lunchSerial(true)">逐个做</button></div>
    <p class="wk-duration">${jobs.length} 道 · ${batches} 批${total ? ' · 约 ' + lunchDuration(total) : ''}</p>
    <p class="wk-help">${rice}。${summary.totals.rice ? '米饭前一晚煮。' : '这周不用煮米饭。'}</p>
    <p class="prep-power">${icon('bolt')}<span>每件厨具单独用墙插，负荷不确定选「逐个做」。</span></p>
    ${missing.length ? `<p class="wk-alert">未排时间和批次 · ${missing.map((x) => esc(x.d?.n || '已移除的菜') + ' ' + x.count + ' 份').join('、')}。请补充自创菜的厨具或换一道菜。</p>` : ''}
    <details class="wk-note"><summary>批量、用时和分装提醒</summary>
      <p>备好食材后开始计时，同一道菜连续做，每台换菜预留 5 分钟。每批份数和时间仅供参考，请按实际容量、说明书和熟度调整。电饭煲需要支持焖炖程序。</p>
      <p>出锅就分装，2 小时内放进冰箱，超过 48 小时才吃的及时冷冻。详见「分盒与煮饭」。</p>
    </details></section>
    <section class="wk-card wk-list"><div class="wk-row"><h3>开工顺序</h3><small>做好 ${done} / ${jobs.length} 道</small></div>
    <ol class="wk-jobs">${jobs.map((j) => lunchCookRow(p, j)).join('')}</ol>
    <button class="dark wk-wide" onclick="lunchOpenPanel('night')">按天分盒和备饭${icon('next')}</button></section>
  </div>`;
}
function lunchSerial(serial) {
  lunchUpdate((p) => (p.serial = serial));
}
function lunchNightView(p, summary) {
  return `<div class="wk-night">
    <div class="wk-tip"><b>周末分菜，前一晚备主食</b>
      <p>准备 ${summary.totals.boxes} 个饭盒。熟菜分浅盒，2 小时内放进冰箱，超过 48 小时才吃的及时冷冻。提前转冷藏解冻。</p>
      <p>米饭煮好后尽量在 1 小时内快速冷却并冷藏，24 小时内吃完。彻底加热，只复热一次。</p>${lunchPrepNotes()}</div>
    <div class="wk-night-cards">${p.days
      .map((day, i) => {
        const label = lunchDayNames[i],
          date = lunchShift(lunchWeek, i),
          c = summary.days[i];
        const packed = p.packed[i] === lunchPackedKey(day),
          ready = p.nights[i] === lunchPackedKey(day);
        return `<section class="wk-card wk-list"><div class="wk-row"><h3>${label} · ${day.count} 盒</h3>
        ${lunchDone(packed ? '已装盒' : '装好了', packed, `lunchCheck('packed',${i})`, label + '装盒')}</div>
        <div class="wk-groups">${lunchGroups(day)
          .map(
            (g) =>
              `<p><b>第 ${g.nums.join('、')} 盒</b>　${esc(lunchNames(g.box))} · ${lunchStaples[g.box.staple]}</p>`,
          )
          .join('')}</div>
        <div class="wk-row wk-eve"><div><small>${lunchMD(lunchShift(date, -1))} ${lunchNights[i]}晚</small><b>${c.rice ? '煮 ' + c.rice + ' 份米饭' : '不用煮饭'}${c.wrap ? ' · 备 ' + c.wrap + ' 张饼皮' : ''}${c.other ? ' · 另备 ' + c.other + ' 份' : ''}</b></div>
        ${lunchDone(ready ? '已备好' : '备好了', ready, `lunchCheck('nights',${i})`, lunchNights[i] + '晚主食')}</div></section>`;
      })
      .join('')}</div></div>`;
}
function renderLunch() {
  if (!lunchWeek) lunchWeek = lunchStart();
  const p = lunchState(lunchWeek),
    summary = lunchAll(p),
    t = summary.totals;
  const monday = lunchMonday();
  const rel = lunchWeek === monday ? '本周' : lunchWeek === lunchShift(monday, 7) ? '下周' : '';
  $('content').innerHTML =
    `${lunchSwitcher(6)}<div class="wk-page${lunchPanel === 'boxes' ? '' : ' wk-compact'}">
    <div class="wk-banner">
      <div class="wk-row"><div class="wk-dates">
        <button class="icon-btn" aria-label="上一周" onclick="lunchMove(-1)">${icon('prev')}</button>
        <span>${rel} ${lunchMD(lunchWeek)} – ${lunchMD(lunchShift(lunchWeek, 4))}</span>
        <button class="icon-btn" aria-label="下一周" onclick="lunchMove(1)">${icon('next')}</button>
      </div>${lunchPanel === 'boxes' ? `<button class="wk-btn wk-choose" onclick="lunchMenuOpen()">${icon('swap')}选菜</button>` : ''}</div>
      <h2>五天午餐 <span>·</span> ${t.boxes} 盒</h2>
      <div class="wk-meta">${summary.list.length} 道菜 · ${lunchStapleText(t)}</div>
      <span class="wk-badge">${db.lunchWeeks?.[lunchWeek] ? '已保存在本机' : '参考搭配 · 修改后自动保存 <button class="wk-use" onclick="lunchKeep()">就用这套</button>'}</span>
    </div>
    <div class="wk-tabs" role="group" aria-label="午餐安排">
      ${[
        ['boxes', '排饭盒'],
        ['cook', '周末开工'],
        ['night', '分盒与煮饭'],
      ]
        .map(
          ([id, name]) =>
            `<button aria-pressed="${lunchPanel === id}" onclick="lunchOpenPanel('${id}')">${name}</button>`,
        )
        .join('')}
    </div>
    ${lunchPanel === 'cook' ? lunchCookView(p, summary) : lunchPanel === 'night' ? lunchNightView(p, summary) : lunchOverview(p, summary)}
  </div>`;
  loadDishPhotos();
}

// The modal is a private draft. Navigating its steps never updates the plan.
function lunchKeep() {
  lunchUpdate(() => {}, '这周的午餐已保存');
}
function lunchRepeat() {
  const old = lunchFromPrevious(lunchWeek);
  if (!old) return;
  const { totals } = lunchAll(old);
  lunchModal(
    '沿用上周的午餐',
    `<p class="wk-help">沿用搭配、人数和厨具设置，做好、装盒和煮饭的勾选重新开始。不会改动上周记录。</p>
    ${old.days
      .map(
        (day, i) =>
          `<div class="wk-preview"><b>${lunchDayNames[i]}<small>${day.count} 盒</small></b><div>${lunchGroups(
            day,
          )
            .map((g) => lunchMealLine(g, lunchGroups(day).length > 1))
            .join('')}</div></div>`,
      )
      .join('')}
    <p class="wk-help">${totals.boxes} 盒 · ${lunchStapleText(totals)}</p>
    <div class="wk-actions"><button class="on" onclick="closePop()">取消</button><button class="dark" onclick="lunchUsePrevious()">沿用这份安排</button></div>`,
  );
}
function lunchUsePrevious() {
  const old = lunchFromPrevious(lunchWeek);
  if (old) lunchUpdate((p) => Object.assign(p, old), '已沿用上周安排', true);
}
function lunchModal(title, html) {
  pop(title, `<div class="wk-modal"><div id="wkAlert" role="alert"></div>${html}</div>`);
  loadDishPhotos($('modal'));
}
function lunchMenuOpen() {
  const plan = lunchState(lunchWeek),
    { list } = lunchAll(plan);
  const group = (role) => list.filter((x) => x.d && lunchRole(x.d) === role).map((x) => x.id);
  const mains = group('main'),
    sides = group('veg');
  lunchEdit = {
    type: 'week',
    plan,
    mains: mains.slice(0, 3),
    sides: sides.slice(0, 3),
    role: 'main',
    term: '',
    station: '',
    preset: plan.preset,
    trimmed: mains.length > 3 || sides.length > 3,
  };
  lunchMenuShow();
}
function lunchMenuSuggest() {
  const e = lunchEdit;
  e.preset = (e.preset + 1) % lunchPresets.length;
  [e.mains, e.sides] = lunchCopy(lunchPresets[e.preset]);
  e.term = '';
  e.station = '';
  e.role = 'main';
  e.trimmed = false;
  lunchMenuShow();
}
function lunchMenuTags() {
  const e = lunchEdit;
  return `<div class="wk-selected">${[
    ['mains', '主菜'],
    ['sides', '配菜'],
  ]
    .map(
      ([key, label]) =>
        `<div><b>${label}</b><div>${e[key].map((id) => `<button aria-label="取消${esc(get(id).n)}" onclick="lunchChoose('${id}')">${esc(get(id).n)}${icon('close')}</button>`).join('') || '<small>还没选</small>'}</div></div>`,
    )
    .join('')}</div>`;
}
function lunchPickerControls() {
  const e = lunchEdit;
  return `<div class="wk-pick-head">
    <div class="wk-row"><input type="search" maxlength="48" id="wkTerm" placeholder="搜菜名，如打抛饭" aria-label="搜索午餐菜品" value="${esc(e.term)}" oninput="lunchEdit.term=this.value;lunchResults()">
    <select aria-label="按周末厨具筛选" onchange="lunchEdit.station=this.value;lunchResults()">
      <option value="">全部厨具</option>${stationIds.map((key) => `<option value="${key}" ${e.station === key ? 'selected' : ''}>${stations[key]}</option>`).join('')}
    </select></div>
    <div class="wk-choice" aria-label="午餐菜品分类">${[
      ['main', '主菜'],
      ['veg', '配菜'],
    ]
      .map(
        ([key, label]) =>
          `<button aria-pressed="${key === e.role}" onclick="lunchFilterRole('${key}')">${label}</button>`,
      )
      .join('')}</div>
    </div><div class="wk-results" id="wkResults"></div>`;
}
function lunchFilterRole(key) {
  const e = lunchEdit;
  e.role = key;
  e.term = '';
  e.station = '';
  if (e.type === 'week') lunchMenuShow();
  else lunchDayPicker(e.slot, key);
}
function lunchMenuShow() {
  const e = lunchEdit;
  lunchModal(
    '选这周的菜',
    `<div class="wk-row"><p class="wk-help">主菜、配菜各选 2～3 道，交叉搭五天。</p>
    <button class="wk-btn shuffle" onclick="lunchMenuSuggest()">${icon('die')}换一组</button></div>
    ${e.trimmed ? '<p class="wk-alert">当前单独加过菜。这里每类先放 3 道，预览后再决定是否重排。</p>' : ''}
    <div id="wkTags">${lunchMenuTags()}</div>
    ${lunchPickerControls()}
    <div class="wk-actions"><button class="on" onclick="closePop()">取消</button><button class="dark" onclick="lunchMenuReview()">预览五天${icon('next')}</button></div>`,
  );
  lunchResults();
}
function lunchResults() {
  const e = lunchEdit,
    group = e.type === 'week';
  const box = group ? null : lunchDraftBox();
  const used = new Set(lunchAll(e.plan).list.map((x) => x.id));
  const rank = (d) =>
    (used.has(d.id) ? 50 : 0) + (db.basket[d.id] ? 20 : 0) + (db.fav.includes(d.id) ? 10 : 0) + d.f;
  const list = lunchFilter(e.role, e.term, e.station).sort((a, b) => rank(b) - rank(a));
  const node = $('wkResults'),
    y = node.scrollTop;
  node.innerHTML =
    list
      .map((d) => {
        const picked = group
          ? e.mains.includes(d.id) || e.sides.includes(d.id)
          : box.dishes.includes(d.id);
        const station = prepMethod(d)?.station;
        const appliances = lunchStews[d.id] ? '电饭煲 / 电磁炉' : stations[station] || '未指定厨具';
        const tag = db.basket[d.id]
          ? '已点 · '
          : db.fav.includes(d.id)
            ? '收藏 · '
            : used.has(d.id)
              ? '本周 · '
              : '';
        const hint = lunchSpecial[d.id]
          ? d.id === 'C06'
            ? ' · 单独配饼'
            : d.id === 'F11'
              ? ' · 已含主食'
              : ' · 只备浇头'
          : '';
        return `<button class="prep-option" aria-pressed="${picked}" onclick="lunchChoose('${d.id}')" ${!group && picked && box.dishes[e.slot] !== d.id ? 'disabled' : ''}>
      ${dishPicture(d, 'option')}<span><b>${esc(d.n)}</b><small>${tag}${appliances}${hint}${d.f <= 2 ? ' · 建议现做' : ''}</small></span>${picked ? icon('check') : icon('plus')}</button>`;
      })
      .join('') || '<p class="wk-help">没有匹配的菜，换个词或选「全部厨具」。</p>';
  node.scrollTop = e.keepScroll ? y : 0;
  e.keepScroll = false;
  loadDishPhotos(node);
}
function lunchChoose(id) {
  const e = lunchEdit,
    d = get(id);
  if (!d) return;
  if (e.type === 'week') {
    const selected = lunchRole(d) === 'veg' ? e.sides : e.mains;
    if (selected.includes(id)) selected.splice(selected.indexOf(id), 1);
    else if (selected.length < 3) selected.push(id);
    else {
      $('wkAlert').textContent = '这类已选 3 道，先点上面的菜名移除一道。';
      return;
    }
    $('wkAlert').textContent = '';
    $('wkTags').innerHTML = lunchMenuTags();
    e.keepScroll = true;
    lunchResults();
    return;
  }
  const b = lunchDraftBox();
  if (b.dishes.includes(id) && b.dishes[e.slot] !== id) return;
  if (e.slot === 0 && id !== b.dishes[0] && lunchSpecial[id]) lunchSetBox(lunchBox(id));
  else {
    if (e.slot === 0 && lunchSpecial[b.dishes[0]] && id !== b.dishes[0]) b.staple = 'rice';
    b.dishes[e.slot] = id;
    lunchSetBox(b);
  }
  lunchDayShow();
}
function lunchMenuReview() {
  const e = lunchEdit;
  if (!e.mains.length) {
    $('wkAlert').textContent = '先选一道主菜。';
    return;
  }
  e.proposal = lunchRotation(
    e.mains,
    e.sides,
    e.plan.days.map((d) => d.count),
  );
  const preview = { ...e.plan, days: e.proposal },
    s = lunchAll(preview),
    cook = lunchCook(preview, s);
  const skipped = e.sides.filter((id) => !s.list.some((x) => x.id === id));
  const absent = stationIds.filter((key) => !cook.jobs.some((j) => j.station === key));
  lunchModal(
    '预览五天午餐',
    `<p class="wk-help">保留每天的人数，应用后会替换这五天的搭配，包括单独改过的饭盒。</p>
    ${e.proposal.map((day, i) => `<div class="wk-preview"><b>${lunchDayNames[i]}<small>${day.count} 盒</small></b>${lunchMealLine(lunchGroups(day)[0], false)}</div>`).join('')}
    <p class="wk-help">${s.totals.boxes} 盒 · ${lunchStapleText(s.totals)}。打抛饭、卷饼等单独成餐，可再改搭配。</p>
    ${skipped.length ? `<p class="wk-alert">没有空位安排${skipped.map((id) => esc(get(id).n)).join('、')}。可返回重选。</p>` : ''}
    ${absent.length ? `<p class="wk-help">这组周末用不到${absent.map((id) => stations[id]).join('、')}。</p>` : ''}
    <div class="wk-actions"><button class="on" onclick="lunchMenuShow()">返回选菜</button><button class="dark" onclick="lunchMenuApply()">应用到五天</button></div>`,
  );
}
function lunchMenuApply() {
  const e = lunchEdit;
  if (!e?.proposal?.length) return;
  lunchUpdate(
    (p) => {
      p.days = lunchCopy(e.proposal);
      p.preset = e.preset;
    },
    '五天午餐已排好',
    true,
  );
}

// Edit all identical boxes together by default. If a day is already mixed,
// open just the first box and ask before applying any one box to all.
function lunchDayOpen(i) {
  const plan = lunchState(lunchWeek),
    day = lunchCopy(plan.days[i]);
  lunchEdit = { type: 'day', index: i, plan, day, which: lunchGroups(day).length === 1 ? -1 : 0 };
  lunchDayShow();
}
function lunchDraftBox() {
  return lunchCopy(lunchEdit.day.boxes[Math.max(0, lunchEdit.which)]);
}
function lunchSetBox(box) {
  const e = lunchEdit;
  if (e.which === -1) e.day.boxes = Array.from({ length: e.day.count }, () => lunchCopy(box));
  else e.day.boxes[e.which] = lunchCopy(box);
}
function lunchEditWhich(which) {
  const e = lunchEdit,
    b = lunchDraftBox();
  if (which === -1 && lunchGroups(e.day).length > 1) {
    e.applyAll = b;
    lunchModal(
      '统一这天的饭盒',
      `<p>用第 ${e.which + 1} 盒的「${esc(lunchNames(b))} · ${lunchStaples[b.staple]}」替换${lunchDayNames[e.index]}全部 ${e.day.count} 盒的搭配？</p>
      <div class="wk-actions"><button class="on" onclick="lunchDayShow()">返回</button><button class="dark" onclick="lunchUnify()">统一搭配</button></div>`,
    );
    return;
  }
  e.which = which;
  lunchDayShow();
}
function lunchUnify() {
  lunchEdit.which = -1;
  lunchSetBox(lunchEdit.applyAll);
  lunchDayShow();
}
function lunchChangeBox(action, arg) {
  const b = lunchDraftBox();
  if (action === 'preset') {
    const d = lunchBox(arg);
    lunchSetBox(d);
  } else {
    if (action === 'staple') b.staple = arg;
    if (action === 'remove' && b.dishes.length > 1) b.dishes.splice(arg, 1);
    lunchSetBox(b);
  }
  lunchDayShow();
}
function lunchDayShow() {
  const e = lunchEdit,
    day = e.day,
    b = lunchDraftBox();
  const together = e.which === -1;
  const message = lunchSpecial[b.dishes[0]]?.[2] || '一般搭一荤一素。也可以去掉配菜，或单独加一道。';
  lunchModal(
    lunchDayNames[e.index] + '的午餐',
    `
    <div class="wk-choice wk-which" role="group" aria-label="编辑范围">
    ${[-1, ...Array.from({ length: day.count }, (_, i) => i)].map((i) => `<button aria-pressed="${e.which === i}" onclick="lunchEditWhich(${i})">${i < 0 ? '一起改' : '第 ' + (i + 1) + ' 盒'}</button>`).join('')}</div>
    <p class="wk-help">${together ? '改这天的 ' + day.count + ' 盒' : '只改第 ' + (e.which + 1) + ' 盒'}。${message}</p>
    ${b.dishes
      .map((id, index) => {
        const d = get(id),
          name = d?.n || '已移除，请换菜';
        return `<div class="wk-row wk-boxitem"><button onclick="lunchDayPicker(${index},'${lunchRole(d) || 'main'}')" aria-label="替换第 ${index + 1} 道菜">
        ${d ? dishPicture(d, 'option') : icon('food')}<b>${esc(name)}</b><small>换菜</small></button>
        ${index > 0 ? `<button class="icon-btn" onclick="lunchChangeBox('remove',${index})" aria-label="移除${esc(name)}">${icon('close')}</button>` : ''}</div>`;
      })
      .join('')}
    ${b.dishes.length < 3 ? `<button class="link wk-btn" onclick="lunchDayPicker(${b.dishes.length},'veg')">${icon('plus')}加一道菜</button>` : ''}
    <h4>每盒的主食</h4><div class="wk-choice" role="group" aria-label="主食选择">
    ${Object.entries(lunchStaples)
      .map(
        ([key, title]) =>
          `<button aria-pressed="${key === b.staple}" onclick="lunchChangeBox('staple','${key}')">${title}</button>`,
      )
      .join('')}</div>
    <div class="wk-shortcuts"><span>整盒换成</span><button onclick="lunchChangeBox('preset','P02')">打抛饭</button><button onclick="lunchChangeBox('preset','C06')">鸡胸肉卷饼</button></div>
    ${
      lunchGroups(day).length > 1
        ? `<p class="wk-help">${day.boxes
            .slice(0, day.count)
            .map((box, i) => `第 ${i + 1} 盒 · ${esc(lunchNames(box))} · ${lunchStaples[box.staple]}`)
            .join('<br>')}</p>`
        : ''
    }
    <div class="wk-actions"><button class="on" onclick="closePop()">取消</button><button class="dark" onclick="lunchDaySave()">保存${lunchDayNames[e.index]}的午餐</button></div>`,
  );
}
function lunchDayPicker(index, role) {
  const e = lunchEdit;
  e.slot = index;
  e.role = role;
  e.term = '';
  e.station = '';
  lunchModal(
    index === lunchDraftBox().dishes.length ? '加一道菜' : '换一道菜',
    `<p class="wk-help">${index === 0 ? '首道菜换成打抛饭、卷饼等单餐时，会同时调整配菜和主食。' : '这次只改这一道，保留已选的主食。'}</p>
    ${lunchPickerControls()}<div class="wk-actions"><button class="on" onclick="lunchDayShow()">返回改搭配</button></div>`,
  );
  lunchResults();
}
function lunchDaySave() {
  const e = lunchEdit;
  lunchUpdate(
    (p) => (p.days[e.index] = lunchCopy(e.day)),
    '已更新' + lunchDayNames[e.index] + '的午餐',
    true,
  );
}

function lunchCookForm() {
  lunchEdit = { type: 'times', plan: lunchState(lunchWeek) };
  lunchSettingsShow();
}
function lunchSettingsShow() {
  const p = lunchEdit.plan,
    s = lunchAll(p),
    c = lunchCook(p, s);
  const stews = s.list.filter((x) => x.d && lunchStews[x.id]);
  lunchModal(
    '调批量和时间',
    `<form onsubmit="event.preventDefault();lunchSettingsSave()">
    <label for="wkClock">备好菜几点开工 <small>选填</small></label>
    <div class="wk-row"><input type="time" id="wkClock" value="${p.start}"><button class="on wk-btn" type="button" onclick="$('wkClock').value=''">清空</button></div>
    <label for="wkStew">周末电饭煲</label><select id="wkStew" onchange="lunchStewChanged(this)">
    <option value="auto">自动安排${stews.length ? ' · ' + esc(lunchJobName(stews[0].d)) : ' · 暂无焖炖菜'}</option>
    ${stews.map((x) => `<option value="${x.id}" ${p.riceJob === x.id ? 'selected' : ''}>${esc(lunchJobName(x.d))}</option>`).join('')}
    <option value="off" ${p.riceJob === 'off' ? 'selected' : ''}>周末不用电饭煲</option></select>
    <p class="wk-help">只在支持焖炖程序的机型上使用。以下份数为假设，请根据装量和说明书调整。每批时间包含预热和翻面。</p>
    <div class="wk-loads"><b>菜名和厨具</b><b>每批几份</b><b>每批分钟</b>
      ${c.jobs
        .map(
          (
            j,
            i,
          ) => `<div>${esc(lunchJobName(j.d))}<small>${stations[j.station]} · ${j.count} 份</small></div>
        <input aria-label="${esc(lunchJobName(j.d))}每批份数" id="wkCap${i}" type="number" required min="1" max="15" step="1" inputmode="numeric" value="${j.cap}">
        <input aria-label="${esc(lunchJobName(j.d))}每批分钟" id="wkMin${i}" type="number" required min="1" max="360" step="1" inputmode="numeric" value="${j.minutes}">`,
        )
        .join('')}
    </div><p id="wkError" role="alert" class="warn"></p>
    <div class="wk-actions"><button type="button" class="on" onclick="closePop()">取消</button><button type="submit" class="dark">更新开工顺序</button></div></form>`,
  );
}
function lunchReadSettings() {
  const p = lunchEdit.plan,
    jobs = lunchCook(p).jobs,
    start = val('wkClock');
  if (start && !lunchValidTime(start)) {
    $('wkError').textContent = '请按 24 小时格式填写开工时间。';
    return false;
  }
  const changes = {};
  for (const [i, j] of jobs.entries()) {
    const cap = Number(val('wkCap' + i)),
      minutes = Number(val('wkMin' + i));
    if (!Number.isInteger(cap) || cap < 1 || cap > 15 || !validPrepMinutes(minutes)) {
      $('wkError').textContent = '每批请填 1～15 份，时间填 1～360 整分钟。';
      return false;
    }
    changes[j.key] = { cap, minutes };
  }
  p.start = start;
  Object.assign(p.settings, changes);
  return true;
}
function lunchStewChanged(select) {
  if (!lunchReadSettings()) {
    select.value = lunchEdit.plan.riceJob;
    return;
  }
  lunchEdit.plan.riceJob = select.value;
  lunchSettingsShow();
}
function lunchSettingsSave() {
  if (!lunchReadSettings()) return;
  const { start, settings, riceJob } = lunchEdit.plan;
  lunchUpdate((p) => Object.assign(p, { start, settings, riceJob }), '已按新批量排好顺序', true);
}

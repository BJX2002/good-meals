'use strict';
function orderChange(change) {
  const next = lunchCopy(orderGet().plan);
  change(next);
  const saved = orderSave(next);
  renderOrderWeek();
  return saved;
}
function orderGoToMonday(mon) {
  orderMonday = mon;
  try {
    history.replaceState({ ...history.state, orderMonday }, '');
  } catch {}
}
function orderMove(delta) {
  orderGoToMonday(lunchShift(orderMonday, delta * 7));
  renderOrderWeek();
}
function orderToggle(i) {
  orderChange((p) => {
    const d = p.days[i];
    if (d.picked) orderSetDay(p, i, null);
    else if (orderSuggested(d)) d.picked = true;
  });
}
function orderAll(picked) {
  orderChange((plan) => orderCheckAll(plan, picked));
}
function orderConfirmClear() {
  const s = orderSummary(orderGet().plan);
  orderDialog(
    '清空这一周？',
    `<p>将清空 ${orderRange(orderMonday)} 的 ${s.qty} 份午餐、称呼和备注。其他周的点单、备餐和日记都会保留。</p>
    <div class="wk-actions"><button class="on" onclick="closePop()">取消</button>
      <button class="dark" onclick="closePop();orderAll(false)">确认清空本周</button></div>`,
  );
}
function orderPickKind(kind, shuffle = false, includeBlank = false) {
  const next = lunchCopy(orderGet().plan);
  if (!orderSuggest(next, kind, shuffle ? (next.turn + 1) % 100000 : 0, includeBlank)) return;
  orderSave(next);
  renderOrderWeek();
}
function orderKindTabs(active, inEditor = false) {
  return `<div role="group" aria-label="${inEditor ? '按肉类选主菜' : '按肉类筛选推荐'}" class="ord-kinds">
   ${orderKinds.map((name, i) => `<button type="button" aria-pressed="${i === active}" onclick="${inEditor ? 'orderEditorKind' : 'orderPickKind'}(${i})">${name}</button>`).join('')}</div>`;
}
function orderRange(mon) {
  return lunchMD(mon) + ' – ' + lunchMD(lunchShift(mon, 4));
}
function orderDates(mon, action) {
  const thisWeek = lunchMonday(),
    prefix = mon === thisWeek ? '本周 ' : mon === lunchShift(thisWeek, 7) ? '下周 ' : '';
  return `<div class="wk-dates">
  <button type="button" class="icon-btn" aria-label="上一周" onclick="${action}(-1)">${icon('prev')}</button>
  <span class="ord-date-full">${prefix}${orderRange(mon)}</span>
  <span class="ord-date-short">${prefix}${orderShortDate(mon)} – ${orderShortDate(lunchShift(mon, 4))}</span>
  <button type="button" class="icon-btn" aria-label="下一周" onclick="${action}(1)">${icon('next')}</button>
 </div>`;
}
function orderMealSummary(d) {
  const ids = [d.main, d.side, d.staple].filter(Boolean),
    name = d.custom || (ids.length ? orderTitle(ids[0]) : '选一道想吃的菜');
  const details = d.custom
    ? '自己写的菜'
    : d.main
      ? [d.side ? orderTitle(d.side) : '', orderStaple(d)].filter(Boolean).join(' · ')
      : ids.length > 1
        ? orderStaple(d)
        : ids.length
          ? '单点'
          : '也可以直接写菜名';
  return `<span class="wk-meal-line">
    ${ids.length ? lunchMini({ dishes: ids.slice(0, 2) }) : `<span class="ord-written">${icon(d.custom ? 'pen' : 'food')}</span>`}
    <span><strong>${esc(name)}</strong><span class="wk-sub">${esc(details)}</span></span>
  </span>`;
}
function orderDayRow(d, i) {
  const label = lunchDayNames[i],
    date = lunchShift(orderMonday, i),
    has = orderHasDish(d),
    picked = d.picked;
  const action = picked ? '修改' : has ? '换菜' : '选菜';
  return `<article class="wk-card wk-day ord-day ${picked ? 'ord-checked' : has ? 'ord-proposal' : 'ord-empty'}" id="ordDay${i}" aria-label="${label}午餐">
   <div class="wk-row ord-day-header">
    <div class="wk-day-name"><b>${label}</b><span>${lunchMD(date)}</span>
    <span class="ord-tag">${picked ? icon('check') + '已点 ' + d.qty + ' 份' : has ? '推荐' : '未点'}</span></div>
    ${
      picked
        ? `<button type="button" class="ord-delete" aria-label="删除${label}午餐" onclick="orderToggle(${i})">${icon('trash')}删除</button>`
        : `<div class="ord-pick-actions"><button class="ord-plain" aria-label="自己写${label}想吃的菜" onclick="orderEdit(${i},true)">${icon('pen')}自己写</button>
      ${
        has
          ? `<button class="ord-select" aria-label="${label}点这份" onclick="orderToggle(${i})">${icon('plus')}点这份</button>`
          : `<button class="ord-select" aria-label="给${label}选菜" onclick="orderEdit(${i})">${icon('plus')}选菜</button>`
      }</div>`
    }
   </div>
   ${
     has
       ? `<button type="button" class="wk-edit" aria-label="改${label}的搭配和份数" onclick="orderEdit(${i})">
     <span>${orderMealSummary(d)}${d.memo ? `<span class="ord-memo">${icon('pen')}${esc(d.memo)}</span>` : ''}</span>
     <span class="wk-edit-link">${action}${icon('next')}</span></button>`
       : ''
   }
   ${picked && !orderIsValid(d) ? '<small class="ord-error">这道菜已从菜单移除，请点修改重新选。</small>' : ''}
  </article>`;
}
function orderLegacyItems() {
  return Object.keys(db.basket).filter(
    (id) => get(id) && Number.isInteger(db.basket[id]) && db.basket[id] > 0,
  );
}
function orderLegacy() {
  const ids = orderLegacyItems();
  if (!ids.length) return '';
  return `<details class="wk-card ord-legacy"><summary>旧单有 ${ids.length} 道菜还没选日期</summary>
 <p class="wk-help">图片仅供参考，配菜以当天为准。给原来单点的菜选好日期，它就会进入本周清单。</p>
 ${db.request ? `<p>原备注　${esc(db.request)}</p>` : ''}
 ${ids
   .map(
     (
       id,
     ) => `<div class="wk-row ord-legacy-item"><button class="ord-legacy-dish" onclick="orderFromMenu('${id}',true)">
 ${dishPicture(get(id), 'option')}<span>${esc(orderTitle(id))} × ${db.basket[id]}<small>选日期 ${icon('next')}</small></span></button>
 <button class="ord-delete" aria-label="移除旧单里的${esc(orderTitle(id))}" onclick="orderDiscardLegacy('${id}')">移除</button></div>`,
   )
   .join('')}
 </details>`;
}
function renderOrderWeek() {
  if (!orderMonday) orderMonday = orderFirstMonday();
  const state = orderGet(),
    p = state.plan,
    s = orderSummary(p),
    days = s.picked.length;
  const suggested = p.days.filter(orderSuggested).length;
  const navCount = $('ordNavCount');
  if (navCount) {
    navCount.textContent = s.qty;
    navCount.hidden = !s.qty;
  }
  const total = days ? `已点 ${days} 天 · ${s.qty} 份` : '还没点餐';
  const tip = days
    ? '已选' + s.picked.map((i) => lunchDayNames[i]).join('、')
    : '点图片换搭配，也能自己写菜名。';
  const fill = suggested
    ? `<button class="wk-btn wk-choose" onclick="orderPickKind(${p.kind},true)">${icon('swap')}换一组</button>`
    : days < 5
      ? `<button class="wk-btn wk-choose" onclick="orderPickKind(${p.kind},true,true)">${icon('food')}看推荐</button>`
      : `<button class="wk-btn wk-choose" onclick="orderReview()">${icon('basket')}看周单</button>`;
  $('content').innerHTML = `<div class="wk-page ord-page">
   <div class="wk-banner"><div class="wk-row">${orderDates(orderMonday, 'orderMove')}${fill}</div>
    <h2>一周点餐 <span>·</span> ${days ? s.qty + ' 份' : '想吃什么？'}</h2>
    <div class="wk-meta">${tip}</div>
    <span class="wk-badge" id="ordBadge">${orderBadge(state)}</span>
   </div>
   ${state.issue ? `<p class="wk-alert" role="alert">${esc(state.issue)}</p>` : ''}
   ${orderLegacy()}
   ${suggested ? `<div class="ord-filter">${orderKindTabs(p.kind)}<small>只换推荐，已点的保留</small></div>` : ''}
   <section class="wk-days" aria-label="按天点午餐">
    <div class="wk-row ord-tools">
     <b>${days ? total : '周一到周五'}</b>
     <div>${days ? `<button type="button" class="ord-plain" onclick="orderConfirmClear()">清空本周</button>` : ''}
     ${suggested ? `<button class="ord-all" type="button" onclick="orderAll(true)">${icon('check')}${suggested === 5 ? '五天都要' : '加上推荐'}</button>` : ''}</div>
    </div>
    ${p.days.map(orderDayRow).join('')}
    <p class="wk-help wk-with">${icon('image')}<span>图片仅供参考，配菜以当天为准，也可能用冷冻蔬菜。</span></p>
   </section>
   ${
     days
       ? `<div class="ord-dock"><div><b aria-live="polite">${total}</b><small>${state.issue ? '请先保存清单' : days === 5 ? '五天都点好啦' : '其余 ' + (5 - days) + ' 天标为未点'}</small></div>
   <button type="button" class="dark ord-submit" onclick="orderReview()">${s.missing.length ? '修正点菜单' : '复制或导出周单'} ${icon('next')}</button></div>`
       : ''
   }
 </div>`;
  loadDishPhotos();
}

function orderDialog(title, content) {
  pop(title, `<div class="wk-modal ord-modal">${content}</div>`);
  loadDishPhotos($('modal'));
}
let orderPending = null;
function orderFromMenu(id, legacy = false) {
  if (!get(id)) return;
  orderPending = { id, legacy, mon: orderMonday || orderFirstMonday() };
  orderDatePicker(0);
}
function orderDatePicker(shift) {
  const pending = orderPending;
  pending.mon = lunchShift(pending.mon, 7 * shift);
  const p = orderGet(pending.mon).plan;
  orderDialog(
    '想哪天吃？',
    `<div class="ord-pending">${dishPicture(get(pending.id), 'option')}<b>${esc(orderTitle(pending.id))}</b></div>
 <div class="ord-week-select">${orderDates(pending.mon, 'orderDatePicker')}</div>
 ${p.days
   .map(
     (
       d,
       i,
     ) => `<button type="button" class="ord-schedule" aria-label="选${lunchDayNames[i]}，${lunchMD(lunchShift(pending.mon, i))}" onclick="orderForDay(${i})">
 <b>${lunchDayNames[i]}<small>${lunchMD(lunchShift(pending.mon, i))}</small></b>
 <span>${d.picked ? esc(orderDescription(d)) + ' × ' + d.qty : '还没点'}</span>${icon('next')}</button>`,
   )
   .join('')}
 <p class="wk-help">选好日期后可以改搭配、写备注，确认后才会保存。</p>`,
  );
}
function orderForDay(index) {
  const { id, mon, legacy } = orderPending;
  const day = orderGet(mon).plan.days[index];
  const meal = orderPlaceDish(day, id);
  if (!meal) return;
  if (legacy) meal.qty = Math.min(9, db.basket[id] || 1);
  orderEdit(index, false, {
    mon,
    meal,
    legacy: legacy ? id : '',
    previous: day.picked ? orderDescription(day) : '',
  });
}
function orderTakeLegacy(id, qty) {
  const count = db.basket[id],
    request = db.request;
  if (!count) return true;
  if (count > qty) db.basket[id] -= qty;
  else delete db.basket[id];
  if (!Object.keys(db.basket).length) db.request = '';
  if (persist()) return true;
  db.basket[id] = count;
  db.request = request;
  return false;
}
function orderDiscardLegacy(id) {
  orderDialog(
    '移除旧单里的菜？',
    `<p>移除${esc(orderTitle(id))}，已选日期的午餐会保留。</p><div class="wk-actions"><button class="on" onclick="closePop()">取消</button><button class="dark" onclick="orderTakeLegacy('${id}',Infinity);closePop();renderOrderWeek()">确认移除</button></div>`,
  );
}
function orderEdit(index, write = false, fromMenu = null) {
  const mon = fromMenu?.mon || orderMonday,
    p = orderGet(mon).plan,
    day = p.days[index];
  const d = fromMenu?.meal || lunchCopy(day);
  const typing = write || !!d.custom;
  const initial = fromMenu ? orderSlot(get(orderPending.id)) : 'main';
  orderDraft = {
    index,
    mon,
    meal: d,
    fromMenu,
    before: JSON.stringify(day),
    slot: initial,
    initial: d[initial],
    kind: p.kind && get(d.main)?.c === p.kind - 1 ? p.kind : 0,
    term: '',
    favs: false,
    typing,
    entry: d.custom || '',
  };
  orderEditPanel();
}
function orderSwitchEntry(type, fromSearch = false) {
  const e = orderDraft;
  e.typing = type;
  if (fromSearch) e.entry = e.term;
  e.term = '';
  orderEditPanel();
}
function orderEditorForm(e, d) {
  if (e.typing)
    return `<div class="ord-type">
    <label for="ordEntry">想吃什么？</label><input type="text" id="ordEntry" maxlength="80" autocomplete="off" placeholder="比如 豆腐脑配油条" value="${esc(e.entry)}" oninput="orderDraft.entry=this.value">
    <button type="button" class="ord-plain" onclick="orderSwitchEntry(false)">${icon('food')}从菜单选</button>
   </div>`;
  return `<div class="ord-combo-row"><div id="ordCombo">${orderMealSummary(d)}</div>
    <button type="button" class="ord-plain" onclick="orderSwitchEntry(true)">${icon('pen')}自己写</button></div>
    <div class="wk-choice ord-slots" role="group" aria-label="要换哪一道">
      ${Object.entries(orderSlots)
        .map(
          ([key, label]) =>
            `<button type="button" aria-pressed="${e.slot === key}" onclick="orderEditorSlot('${key}')">${label}</button>`,
        )
        .join('')}
    </div>
    ${e.slot === 'main' ? orderKindTabs(e.kind, true) : ''}
    <div class="ord-search"><label class="searchbox" for="ordSearch">${icon('search')}<input type="search" id="ordSearch" aria-label="搜索${orderSlots[e.slot]}" placeholder="搜索${orderSlots[e.slot]}，如${e.slot === 'main' ? '打抛饭' : e.slot === 'side' ? '南瓜' : '杂粮饭'}" maxlength="50" oninput="orderDraft.term=this.value;orderEditorList()"></label>
    <button type="button" class="wk-btn" aria-pressed="${e.favs}" onclick="orderEditorFavorite()">${icon('heart')}收藏</button></div>
    <div class="wk-results" id="ordOptions"></div>`;
}
function orderEditPanel() {
  const e = orderDraft,
    d = e.meal;
  orderDialog(
    lunchDayNames[e.index] + ' · ' + lunchMD(lunchShift(e.mon, e.index)),
    `
    ${e.fromMenu?.previous ? `<p class="wk-help ord-before">原来点了 ${esc(e.fromMenu.previous)}，保存后更新这一天。</p>` : ''}
    ${orderEditorForm(e, d)}
    <label class="ord-input" for="ordMemo"><span>当天备注</span><input type="text" id="ordMemo" aria-label="${lunchDayNames[e.index]}备注" autocomplete="off" maxlength="100" value="${esc(d.memo)}" oninput="orderDraft.meal.memo=this.value" placeholder="比如 微辣，不放香菜"></label>
    <div id="orderStatus" role="status"></div>
    <div class="wk-actions ord-edit-actions">
      <div class="ord-qty" role="group" aria-label="这天点几份">
        <button type="button" id="ordMinus" aria-label="少点一份" onclick="orderAdjust(-1)" ${d.qty === 1 ? 'disabled' : ''}>−</button>
        <b aria-live="polite" id="ordQty">${d.qty} 份</b>
        <button type="button" id="ordPlus" aria-label="多点一份" onclick="orderAdjust(1)" ${d.qty === 9 ? 'disabled' : ''}>＋</button>
      </div>
      <button type="button" class="dark" onclick="orderEditApply()">保存${lunchDayNames[e.index]}</button>
    </div>`,
  );
  if (e.typing) $('ordEntry')?.focus();
  else orderEditorList();
}
function orderEditorSlot(key) {
  orderDraft.slot = key;
  orderDraft.initial = orderDraft.meal[key];
  orderDraft.term = '';
  orderDraft.favs = false;
  orderEditPanel();
}
function orderEditorKind(kind) {
  orderDraft.kind = kind;
  orderDraft.term = '';
  orderEditPanel();
}
function orderEditorFavorite() {
  orderDraft.favs = !orderDraft.favs;
  orderDraft.term = '';
  orderEditPanel();
}
function orderEditorList(keep = false) {
  const e = orderDraft,
    slot = e.slot,
    m = e.meal,
    node = $('ordOptions'),
    scroll = node.scrollTop;
  const items = orderOptions(slot, e.kind, e.term, e.favs);
  const active = m.small && slot === 'staple' ? 'small' : m[slot];
  items.sort((a, b) => Number(b.id === e.initial) - Number(a.id === e.initial));
  const opts =
    slot === 'side'
      ? [['', '不加配菜']]
      : slot === 'staple'
        ? [
            ['small', '少饭'],
            ['', m.main === 'C06' || m.main === 'F11' ? '不另加主食' : '不加主食'],
          ]
        : m.main && (m.side || m.staple)
          ? [['', '不加主菜']]
          : [];
  const quick = opts
    .map(
      ([id, n]) =>
        `<button type="button" aria-pressed="${active === id}" onclick="orderEditorChoose('${id}')">${n}</button>`,
    )
    .join('');
  node.innerHTML =
    (quick ? `<div class="ord-quick">${quick}</div>` : '') +
    items
      .map((d) => {
        const note = db.fav.includes(d.id) ? '已收藏' : cats[d.c];
        const sub =
          lunchSpecial[d.id]?.[0] === 'rice'
            ? '盖饭，可改饭量'
            : d.id === 'C06'
              ? '自带饼皮'
              : d.id === 'F11'
                ? '自带意面'
                : '';
        return `<button type="button" aria-pressed="${active === d.id}" class="prep-option" onclick="orderEditorChoose('${d.id}')">
      ${dishPicture(d, 'option')}<span><b>${esc(d.n)}</b><small>${esc(note)}${sub ? ' · ' + sub : ''}</small></span>
      ${icon(active === d.id ? 'check' : 'plus')}</button>`;
      })
      .join('') +
    (!items.length
      ? `<p class="wk-help">${e.favs ? '这里还没有匹配的收藏，点「收藏」可看全部。' : '没找到，试试换个词或切换分类。'}</p>${e.term.trim() ? '<button type="button" class="on" onclick="orderSwitchEntry(true,true)">把搜索词写成菜名</button>' : ''}`
      : '');
  node.scrollTop = keep ? scroll : 0;
  loadDishPhotos(node);
}
function orderEditorChoose(id) {
  const e = orderDraft,
    m = e.meal;
  if (m.custom) {
    m.custom = '';
  }
  if (e.slot === 'main') {
    if (!id) m.main = '';
    else {
      const fallback = lunchPresets[0][1][e.index % 2];
      if (!m.main && !m.side && !m.staple)
        Object.assign(m, { main: id, staple: orderDefaultMeal(id, '').staple });
      else orderMainChange(m, id, fallback);
    }
  } else if (e.slot === 'side') m.side = id;
  else {
    m.staple = id === 'small' ? 'R01' : id;
    m.small = id === 'small';
  }
  $('ordCombo').innerHTML = orderMealSummary(m);
  loadDishPhotos($('ordCombo'));
  $('orderStatus').textContent = '';
  orderEditorList(true);
}
function orderAdjust(delta) {
  const meal = orderDraft.meal;
  meal.qty = Math.min(9, Math.max(1, meal.qty + delta));
  $('ordQty').textContent = meal.qty + ' 份';
  $('ordMinus').disabled = meal.qty <= 1;
  $('ordPlus').disabled = meal.qty >= 9;
}
function orderEditApply() {
  const e = orderDraft;
  if (!e || (!e.fromMenu && orderMonday !== e.mon)) return;
  const d = e.meal;
  const next = e.typing
    ? { ...orderEmpty(), qty: d.qty, custom: orderOneLine(e.entry, 80).trim(), memo: d.memo }
    : { ...d };
  if (!orderIsValid(next) || (!e.typing && next.custom)) {
    $('orderStatus').textContent = e.typing
      ? '先写下这天想吃的菜吧。'
      : orderHasDish(next) && !next.custom
        ? '原来的菜已移除，请重新选。'
        : '请挑一道菜，也可以点「自己写」。';
    return;
  }
  next.memo = orderOneLine(next.memo, 100).trim();
  orderRefreshFromDisk(e.mon);
  const p = lunchCopy(orderGet(e.mon).plan);
  if (JSON.stringify(p.days[e.index]) !== e.before) {
    $('orderStatus').textContent = '另一页改过这一天，请关闭后重新点菜。';
    return;
  }
  orderSetDay(p, e.index, next);
  const saved = orderSave(p, e.mon);
  const old = e.fromMenu?.legacy;
  if (saved && old && Object.keys(orderSlots).some((k) => next[k] === old))
    orderTakeLegacy(old, next.qty);
  closePop();
  orderDraft = null;
  orderPending = null;
  if (e.fromMenu) {
    if (page === 2) orderGoToMonday(e.mon);
    else orderMonday = e.mon;
    go(2);
    $('ordDay' + e.index)?.scrollIntoView({ block: 'center' });
  } else renderOrderWeek();
}
// The only outgoing payload is the visible text preview. Never infer a
// destination, send a request to a server or launch sharing on page load.
function orderReview() {
  const state = orderGet(),
    p = state.plan,
    s = orderSummary(p);
  if (!s.qty) {
    msg('先点一份午餐吧');
    return;
  }
  if (s.missing.length) {
    orderEdit(s.missing[0]);
    return;
  }
  const text = orderText(orderMonday, p);
  const native = typeof navigator.share === 'function';
  orderDialog(
    '确认一周点餐',
    `
    <div class="wk-row ord-preview-title"><b>已点 ${s.picked.length} 天 · 共 ${s.qty} 份</b><button class="link wk-btn" onclick="closePop()">返回修改</button></div>
    ${orderLegacyItems().length ? '<p class="wk-help">旧单里还有未选日期的菜，返回补选后才能一起发。</p>' : ''}
    <textarea id="ordText" aria-label="点菜单文字预览" readonly rows="7">${esc(text)}</textarea>
    <details class="ord-extras"><summary>${p.nick || p.note ? '修改称呼和全周备注' : '填写称呼和全周备注'} <small>选填</small></summary>
    <label for="ordNick">怎么称呼你 <small>选填</small></label>
    <input type="text" id="ordNick" autocomplete="off" maxlength="24" placeholder="例如 小林" value="${esc(p.nick)}" oninput="orderReviewInput()">
    <label for="ordNote">全周备注 <small>选填</small></label>
    <textarea id="ordNote" maxlength="180" rows="2" placeholder="比如 这一周都不要香菜" oninput="orderReviewInput()">${esc(p.note)}</textarea>
    </details>
    <p class="wk-help" id="orderStatus" role="status" aria-live="polite">${esc(state.issue) || '复制后粘贴到微信，只发上面的文字。'}</p>
    <div class="wk-actions ord-send">
      <button type="button" class="on" onclick="orderExport()">导出 TXT</button>
      ${native ? '<button class="on" id="ordNative" type="button" onclick="orderDeliver(true)">手机分享</button>' : ''}
      <button type="button" class="dark" id="ordCopy" onclick="orderDeliver(false)">复制周单</button>
    </div>`,
  );
  orderFitPreview();
}
function orderFitPreview() {
  const box = $('ordText');
  if (!box?.style || !box.clientWidth) return;
  box.style.height = 'auto';
  box.style.height = box.scrollHeight + 3 + 'px';
}
function orderReviewInput() {
  const p = orderGet().plan;
  p.nick = orderOneLine($('ordNick').value, 24);
  p.note = orderOneLine($('ordNote').value, 180);
  orderSave(p);
  const text = orderText(orderMonday, p);
  $('ordText').value = text;
  orderFitPreview();
  $('orderStatus').textContent = orderGet().issue || '只分享上面的文字，改完请重新复制。';
  $('ordCopy').textContent = '复制周单';
  orderRefreshBadge();
}
function orderRefreshBadge() {
  const badge = $('ordBadge'),
    state = orderGet();
  if (badge) badge.textContent = orderBadge(state);
}
function orderBadge(state) {
  return state.issue ? '仅本页可用' : state.raw ? '点菜单已存本机' : '选好后再发给大厨';
}
function orderExport() {
  const field = $('ordText'),
    status = $('orderStatus');
  orderRefreshFromDisk();
  if (field !== $('ordText')) return;
  if (!field || !status || !field.value || field.value !== orderText(orderMonday, orderGet().plan))
    return;
  try {
    const link = document.createElement('a');
    const blob = new Blob(['\uFEFF', field.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    link.download = '一周点餐-' + orderMonday + '.txt';
    link.href = url;
    link.hidden = true;
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    status.textContent = '已请求导出本周清单。若微信没有显示文件，点「复制周单」即可。';
  } catch {
    status.textContent = '这个浏览器无法下载文件，请点「复制周单」发到微信。';
  }
}
async function orderDeliver(native) {
  const field = $('ordText'),
    status = $('orderStatus');
  orderRefreshFromDisk();
  if (field !== $('ordText')) return;
  if (!field || !status || !field.value || field.value !== orderText(orderMonday, orderGet().plan))
    return;
  const text = field.value;
  const fresh = () => field === $('ordText') && field.value === text;
  if (native) {
    try {
      await navigator.share({ text });
      if (fresh()) status.textContent = '请在所选应用中确认是否发送成功。点菜单已保留。';
    } catch (error) {
      if (fresh())
        status.textContent =
          error?.name === 'AbortError'
            ? '已取消分享，点菜单还在。'
            : '这个浏览器暂时无法分享，点「复制周单」后发到微信。';
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    if (!fresh()) return;
    $('ordCopy').textContent = '已复制 · 再复制';
    status.textContent = '已复制。打开微信，粘贴到聊天里发给大厨。';
  } catch {
    if (!fresh()) return;
    field.focus();
    field.select();
    if (field.setSelectionRange) field.setSelectionRange(0, text.length);
    status.textContent = '浏览器无法自动复制，请长按上方文字，选「全选」再复制到微信。';
  }
}

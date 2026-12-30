'use strict';
function orderTabs(active) {
  const n = Object.values(db.basket).reduce((sum, count) => sum + count, 0);
  return `<div class="wk-switch" role="group" aria-label="点餐方式">
    <button type="button" aria-pressed="${active === 2}" onclick="go(2)">${icon('basket')}一周点餐</button>
    <button type="button" aria-pressed="${active === 7}" onclick="go(7)">${icon('food')}单点菜品${n ? ' · ' + n : ''}</button>
  </div>`;
}
function orderChange(change) {
  const next = lunchCopy(orderGet().plan);
  change(next);
  orderSave(next);
  renderOrderWeek();
}
function orderMove(delta) {
  orderMonday = lunchShift(orderMonday, delta * 7);
  try {
    history.replaceState({ ...history.state, orderMonday }, '');
  } catch {}
  renderOrderWeek();
}
function orderToggle(i) {
  orderChange((plan) => {
    plan.days[i].picked = !plan.days[i].picked;
    if (!plan.days[i].picked && plan.kind && get(plan.days[i].main)?.c !== plan.kind - 1)
      plan.days[i] = orderSuggestions(plan.kind, plan.turn)[i];
  });
}
function orderAll(picked) {
  orderChange((plan) => orderCheckAll(plan, picked));
}
function orderPickKind(kind, shuffle = false) {
  const next = lunchCopy(orderGet().plan);
  if (!orderSuggest(next, kind, shuffle ? (next.turn + 1) % 100000 : 0)) {
    msg('五天都点好啦，点「改搭配」可以单独换菜。');
    return;
  }
  orderSave(next);
  renderOrderWeek();
}
function orderKindTabs(active, inEditor = false, disabled = false) {
  return `<div role="group" aria-label="${inEditor ? '按肉类选主菜' : '按肉类筛选推荐'}" class="ord-kinds">
   ${orderKinds.map((name, i) => `<button type="button" aria-pressed="${i === active}" onclick="${inEditor ? 'orderEditorKind' : 'orderPickKind'}(${i})" ${disabled ? 'disabled' : ''}>${name}</button>`).join('')}</div>`;
}
function orderMealSummary(d) {
  const details = [d.side ? orderTitle(d.side) : '', orderStaple(d)].filter(Boolean).join(' · ');
  return `<span class="wk-meal-line">
    ${lunchMini({ dishes: [d.main, d.side].filter(Boolean) })}
    <span><strong>${esc(orderTitle(d.main))}</strong><span class="wk-sub">${esc(details)}</span></span>
  </span>`;
}
function orderDayRow(d, i) {
  const label = lunchDayNames[i],
    date = lunchShift(orderMonday, i);
  return `<article class="wk-card wk-day ord-day ${d.picked ? 'ord-checked' : ''}" aria-label="${label}午餐">
    <div class="wk-row"><div class="wk-day-name"><b>${label}</b><span>${lunchMD(date)}</span>${date === today() ? '<em>今天</em>' : ''}</div>
    <button type="button" class="ord-select" aria-label="${label}${d.picked ? '取消点餐' : '点这份'}" aria-pressed="${d.picked}" onclick="orderToggle(${i})">
      ${icon(d.picked ? 'check' : 'plus')}${d.picked ? '已点 ' + d.qty + ' 份' : '点这份'}</button></div>
    <button type="button" class="wk-edit" aria-label="改${label}的搭配和份数" onclick="orderEdit(${i})">
      <span>${orderMealSummary(d)}</span><span class="wk-edit-link">改搭配${icon('next')}</span></button>
    ${orderIsValid(d) ? '' : '<small class="ord-error">原来的菜不在菜单里了，点「改搭配」重新选。</small>'}
  </article>`;
}
function orderReviewButton(summary, mobile = false) {
  const { qty, missing } = summary;
  return `<button type="button" class="dark ord-submit ${mobile ? '' : 'wk-wide'}" onclick="orderReview()" ${!qty ? 'disabled' : ''}>
    ${missing.length ? '修正点菜单' : '预览并发送'} ${icon('next')}</button>`;
}
function orderAside(p, summary) {
  const { picked, qty } = summary;
  const days = qty ? picked : [0, 1, 2, 3, 4];
  return `<aside class="wk-side ord-side">
    <section class="wk-card wk-list"><div class="wk-row"><h3>我的点菜单</h3><span class="ord-total">${qty ? '共 ' + qty + ' 份' : '还没点'}</span></div>
    <p class="wk-help">${qty ? '点菜名可改搭配和份数，只发送选中的午餐。' : '挑几天试试，点右边的加号加入点菜单。'}</p>
    ${days
      .map((i) => {
        const d = p.days[i],
          dish = get(d.main);
        return `<div class="wk-tally ord-tally">
        <button class="ord-tally-info" onclick="orderEdit(${i})" aria-label="编辑${lunchDayNames[i]}午餐">
        ${dish ? dishPicture(dish, 'option') : icon('food')}<span><small>${lunchDayNames[i]}</small><b>${esc(orderTitle(d.main))}</b></span></button>
        ${
          qty
            ? `<div><b>${d.qty} 份</b><button class="icon-btn" aria-label="移除${lunchDayNames[i]}午餐" onclick="orderToggle(${i})">${icon('close')}</button></div>`
            : `<button class="icon-btn on" aria-label="加入${lunchDayNames[i]}午餐" onclick="orderToggle(${i})">${icon('plus')}</button>`
        }
      </div>`;
      })
      .join('')}
    ${orderReviewButton(summary)}
    <p class="wk-help ord-private">${icon('lock')}可加称呼和备注。选好后由你发给大厨。</p></section>
  </aside>`;
}
function renderOrderWeek() {
  if (!orderMonday) orderMonday = orderFirstMonday();
  const state = orderGet(),
    p = state.plan,
    s = orderSummary(p);
  const mon = lunchMonday();
  const rel = orderMonday === mon ? '本周' : orderMonday === lunchShift(mon, 7) ? '下周' : '';
  const allPicked = s.picked.length === 5;
  const amount = s.qty ? `已点 ${s.picked.length} 天 · ${s.qty} 份` : '还没选午餐';
  $('content').innerHTML = `${orderTabs(2)}<div class="wk-page ord-page">
    <div class="wk-banner">
      <div class="wk-row"><div class="wk-dates">
        <button type="button" class="icon-btn" aria-label="上一周" onclick="orderMove(-1)">${icon('prev')}</button>
        <span class="ord-date-full">${rel} ${lunchMD(orderMonday)} – ${lunchMD(lunchShift(orderMonday, 4))}</span>
        <span class="ord-date-short">${rel} ${orderShortDate(orderMonday)} – ${orderShortDate(lunchShift(orderMonday, 4))}</span>
        <button type="button" class="icon-btn" aria-label="下一周" onclick="orderMove(1)">${icon('next')}</button>
      </div>${allPicked ? `<button class="wk-btn wk-choose" onclick="orderReview()">${icon('basket')}看清单</button>` : `<button class="wk-btn wk-choose" onclick="orderPickKind(${p.kind},true)">${icon('swap')}换一组</button>`}</div>
      <h2>五天午餐 <span>·</span> ${s.qty ? '已点 ' + s.qty + ' 份' : '想吃什么？'}</h2>
      <div class="wk-meta">${s.qty ? '选了' + s.picked.map((i) => lunchDayNames[i]).join('、') : '想吃哪天点哪天，也可以自己换菜。'}</div>
      <span class="wk-badge" id="ordBadge">${orderBadge(state)}</span>
    </div>
    ${state.issue ? `<p class="wk-alert" role="alert">${esc(state.issue)}</p>` : ''}
    <div class="ord-filter">${orderKindTabs(p.kind, false, allPicked)}
      <small>${allPicked ? '五天都选好了，想换菜可以点「改搭配」。' : '筛选只换未点的推荐，已点的会保留。'}</small>
    </div>
    <div class="wk-grid">
      <section class="wk-days" aria-label="按天点午餐">
        <div class="wk-row wk-size"><b>${p.kind && !allPicked ? orderKinds[p.kind] + '推荐' : '周一到周五'}</b>
          <button class="wk-btn ord-all" type="button" onclick="orderAll(${!allPicked})">${icon(allPicked ? 'close' : 'check')}${allPicked ? '取消全选' : '五天都要'}</button></div>
        ${p.days.map(orderDayRow).join('')}
        <p class="wk-help wk-with">${icon('image')}<span>图片仅供参考，配菜以当天为准，也可能用冷冻蔬菜。可以在发送前写下忌口。</span></p>
      </section>
      ${orderAside(p, s)}
    </div>
    <div class="ord-dock" ${s.qty ? '' : 'hidden'}><div><b aria-live="polite">${amount}</b><small>选好后发给大厨</small></div>${orderReviewButton(s, true)}</div>
  </div>`;
  loadDishPhotos();
}

function orderDialog(title, content) {
  pop(title, `<div class="wk-modal ord-modal">${content}</div>`);
  loadDishPhotos($('modal'));
}
function orderEdit(index) {
  const p = orderGet().plan,
    day = p.days[index];
  orderDraft = {
    index,
    mon: orderMonday,
    meal: lunchCopy(day),
    original: day.picked,
    slot: 'main',
    initial: day.main,
    kind: p.kind && get(day.main)?.c === p.kind - 1 ? p.kind : 0,
    term: '',
    favs: false,
  };
  orderEditPanel();
}
function orderEditPanel() {
  const e = orderDraft,
    d = e.meal;
  orderDialog(
    lunchDayNames[e.index] + ' · ' + lunchMD(lunchShift(e.mon, e.index)),
    `
    <div id="ordCombo">${orderMealSummary(d)}</div>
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
    <div class="wk-results" id="ordOptions"></div>
    <div id="orderStatus" role="status"></div>
    <div class="wk-actions ord-edit-actions">
      <div class="ord-qty" role="group" aria-label="这天点几份">
        <button type="button" id="ordMinus" aria-label="少点一份" onclick="orderAdjust(-1)" ${d.qty === 1 ? 'disabled' : ''}>−</button>
        <b aria-live="polite" id="ordQty">${d.qty} 份</b>
        <button type="button" id="ordPlus" aria-label="多点一份" onclick="orderAdjust(1)" ${d.qty === 9 ? 'disabled' : ''}>＋</button>
      </div>
      <button type="button" class="dark" onclick="orderEditApply()">${e.original ? '保存修改' : '加入点菜单'}</button>
    </div>`,
  );
  orderEditorList();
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
        const note = db.fav.includes(d.id) ? '已收藏' : db.basket[d.id] ? '单点已选' : cats[d.c];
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
      ? `<p class="wk-help">${e.favs ? '这里还没有匹配的收藏，点「收藏」可看全部。' : '没找到，试试换个词或切换分类。'}</p>`
      : '');
  node.scrollTop = keep ? scroll : 0;
  loadDishPhotos(node);
}
function orderEditorChoose(id) {
  const e = orderDraft,
    m = e.meal;
  if (e.slot === 'main') {
    const fallback = lunchPresets[0][1][e.index % 2];
    orderMainChange(m, id, fallback);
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
  if (!e || orderMonday !== e.mon) return;
  if (!orderIsValid(e.meal)) {
    $('orderStatus').textContent = '原来的菜已移除，请换一道再保存。';
    return;
  }
  closePop();
  orderChange((p) => (p.days[e.index] = { ...e.meal, picked: true }));
  orderDraft = null;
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
    '确认点菜单',
    `
    <p class="wk-help ord-intro">只发送下方的文字。复制后粘贴到微信，发给做饭的人就好。</p>
    <label for="ordNick">怎么称呼你 <small>选填</small></label>
    <input type="text" id="ordNick" autocomplete="off" maxlength="24" placeholder="例如 小林" value="${esc(p.nick)}" oninput="orderReviewInput()">
    <label for="ordNote">备注或忌口 <small>选填</small></label>
    <textarea id="ordNote" maxlength="180" rows="2" placeholder="例如 周三少辣，不放香菜" oninput="orderReviewInput()">${esc(p.note)}</textarea>
    <div class="wk-row ord-preview-title"><b>将要发送的内容</b><button class="link wk-btn" onclick="closePop()">返回改餐</button></div>
    <textarea id="ordText" aria-label="点菜单文字预览" readonly rows="${Math.min(10, 3 + s.picked.length * 2)}">${esc(text)}</textarea>
    <p class="wk-help" id="orderStatus" role="status" aria-live="polite">${esc(state.issue) || '不会附带照片、日记、评分或热量。'}</p>
    <div class="wk-actions ord-send">
      ${native ? '<button class="on" id="ordNative" type="button" onclick="orderDeliver(true)">手机分享</button>' : ''}
      <button type="button" class="dark" id="ordCopy" onclick="orderDeliver(false)">复制点菜单</button>
    </div>`,
  );
}
function orderReviewInput() {
  const p = orderGet().plan;
  p.nick = orderOneLine($('ordNick').value, 24);
  p.note = orderOneLine($('ordNote').value, 180);
  orderSave(p);
  const text = orderText(orderMonday, p);
  $('ordText').value = text;
  $('orderStatus').textContent = orderGet().issue || '只分享上面的文字，改完请重新复制。';
  $('ordCopy').textContent = '复制点菜单';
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
async function orderDeliver(native) {
  const field = $('ordText'),
    status = $('orderStatus');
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
            : '这个浏览器暂时无法分享，点「复制点菜单」后发到微信。';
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

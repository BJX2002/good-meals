const raw = `日式照烧鸡排 西蓝花、胡萝卜 5
卤鸡腿 香菇、四季豆 5
新疆大盘鸡 彩椒、土豆 4
重庆辣子鸡 四季豆、杏鲍菇 3
咖喱鸡 胡萝卜、南瓜 5
鸡胸肉卷饼 彩椒、毛豆 4
孜然鸡腿肉 杏鲍菇、四季豆 5
韩式辣酱鸡 芝麻菠菜、毛豆 5
黑椒鸡肉粒 彩椒、蘑菇 5
奥尔良烤鸡腿 南瓜、西蓝花 4
黄焖鸡 香菇、胡萝卜 5
三杯鸡 杏鲍菇、九层塔 4
宫保鸡丁 胡萝卜、花生 4
柠檬黑椒鸡排 抱子甘蓝、南瓜 4
印度黄油鸡 西蓝花、菠菜 5
香菇滑鸡 香菇、木耳 5
豆豉蒸鸡 南瓜、四季豆 5
麻辣鸡肉丁 藕丁、毛豆 4

清炖牛肋条 白萝卜、香菇 4
番茄牛肋条 胡萝卜、西芹 5
咖喱牛肉 胡萝卜、南瓜 5
黑椒牛肉粒 杏鲍菇、彩椒 5
孜然牛肉 四季豆、杏鲍菇 5
红烧牛腱 胡萝卜、香菇 5
日式肥牛饭 杏鲍菇、毛豆 4
韩式烤牛肉 菠菜、胡萝卜 4
番茄牛肉丸 西蓝花、蘑菇 5
牛肉麻婆豆腐 四季豆、毛豆 4
墨西哥辣肉酱 红腰豆、玉米 5
意式番茄牛肉酱 胡萝卜、蘑菇 5
泰式打抛牛肉 四季豆、彩椒 5
沙茶牛肉 西蓝花、杏鲍菇 4
土耳其风味牛肉饼 南瓜、抱子甘蓝 5

台式卤肉饭 香菇、四季豆 5
泰式打抛饭 四季豆、彩椒 5
鱼香肉丝 木耳、胡萝卜 5
京酱肉丝 豆干、胡萝卜 4
肉末四季豆 四季豆、香菇 5
豆豉蒸排骨 南瓜 5
黑椒猪扒 杏鲍菇、西蓝花 4
梅菜扣肉 四季豆 5
日式生姜烧猪肉 杏鲍菇、胡萝卜 4
肉末烧茄子 毛豆、彩椒 3
香干肉丝 芹菜、胡萝卜 4
莲藕肉饼 西蓝花、南瓜 5
香菇蒸肉饼 毛豆、胡萝卜 5
红烧狮子头 香菇、四季豆 5

豆豉鲮鱼油麦菜 现炒更香 1
豆豉鲮鱼四季豆 干煸四季豆 5
豆豉鲮鱼西蓝花 炒西蓝花 5
照烧三文鱼 毛豆、西蓝花 4
味噌烤三文鱼 南瓜、菠菜 4
番茄巴沙鱼 番茄、蘑菇 4
滑蛋虾仁 毛豆 2
西蓝花炒虾仁 西蓝花、胡萝卜 3
咖喱鱼柳 胡萝卜、南瓜 4
泰式红咖喱虾 彩椒、四季豆 3
金枪鱼番茄意面 番茄、蘑菇 4
香煎鲭鱼 南瓜、毛豆 4

黑椒炒西蓝花 8分钟 5
干煸四季豆 12分钟 5
海盐毛豆仁 6分钟 5
黑椒烤贝贝南瓜 20分钟 5
干煎杏鲍菇 12分钟 5
日式芝麻菠菜 8分钟 4
烤抱子甘蓝 20分钟 4
胡萝卜玉米青豆 8分钟 5
黑椒炒双菇 12分钟 5
烤白花椰菜 20分钟 4
蚝油香菇 10分钟 5
孜然藕片 10分钟 4
木耳炒胡萝卜 8分钟 4
番茄烩杂蔬 15分钟 4
烤红薯块 25分钟 5
毛豆炒香干 10分钟 5
黑椒芦笋 8分钟 3

白米饭 百搭 5
小米杂粮饭 中式家常菜 5
糙米白米混合饭 烤鸡排 5
意大利螺旋面 番茄肉酱 4
全麦卷饼 鸡胸肉、牛肉末 5
烤红薯 烤肉、鸡排 5
土豆泥 牛肉饼、鸡排 4
番茄焖饭 鸡腿、牛肉 4
蛋炒饭 辣子鸡、四季豆 4
墨西哥风味米饭 辣肉酱 5

日式汉堡肉 黑椒蘑菇汁 5
印度风味番茄酸奶鸡 菠菜、米饭 4
豆豉鲮鱼杏鲍菇 先干煎蘑菇 4
豆豉鲮鱼芥蓝梗 切片快炒 4
豆豉鲮鱼炒饭 鸡蛋、毛豆 5`,
  cats = ['鸡肉', '牛肉', '猪肉', '海鲜', '配菜', '主食'],
  ids = 'CBPFVRX',
  $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
let base = raw
  .trim()
  .split('\n\n')
  .flatMap((group, i) =>
    group.split('\n').map((s, j) => {
      let [n, a, f] = s.split(' ');
      return {
        id: ids[i] + String(j + 1).padStart(2, '0'),
        n,
        a,
        f: +f,
        c: i === 6 ? [1, 0, 3, 3, 5][j] : i,
      };
    }),
  );
function detail(id) {
  let d = get(id),
    r = db.reviews[id] || {};
  pop(
    d.n,
    `${dishPicture(d, 'detail')}${photoNote()}<p class="detail-caption">${cats[d.c]}${prepMethod(d) && /^\d+\s*分钟/.test(d.a) ? '' : ' · ' + dishCaption(d)}</p>${prepInfo(d)}<div class="box">预计冷冻表现　<span class="star">${'★'.repeat(d.f) + '☆'.repeat(5 - d.f)}</span><br><small>${d.f <= 2 ? '建议现做，复热容易影响口感。' : d.f === 3 ? '建议先冻一份试试口感。' : '适合尝试分装冷冻。'} 仅供参考</small></div><p style="white-space:pre-wrap">${esc(d.note || '默认不加葱类和香菜。使用现成酱料时请核对配料表。')}</p><div class="row"><button class="on" onclick="closePop();add('${id}')">＋ 点这道</button><button class="on" onclick="record('${id}')">记一餐</button>${id.startsWith('U') ? `<button onclick="edit('${id}')">编辑</button>` : ''}</div>
<form onsubmit="event.preventDefault();review('${id}')"><label>我的复热评分 · 10 分制</label><select id="score" aria-label="复热评分"><option value="">还没试过</option>${Array.from({ length: 10 }, (_, j) => `<option ${r.score == 10 - j ? 'selected' : ''} value="${10 - j}">${10 - j} 分</option>`).join('')}</select><label>试吃笔记</label><textarea id="taste" placeholder="冻了几天？复热后会出水吗？">${esc(r.note)}</textarea><button class="dark">保存评价</button></form>`,
  );
  loadDishPhotos($('modal'));
}
function review(id) {
  db.reviews[id] = { score: +val('score'), note: val('taste') };
  closePop();
  save();
  msg('已保存评价');
}
function edit(id) {
  let d = get(id) || {};
  pop(
    id ? '编辑菜品' : '添加新菜',
    `<form onsubmit="event.preventDefault();storeDish('${id || ''}')"><label>菜名</label><input id="dishName" aria-label="菜名" maxlength="60" required value="${esc(d.n)}">${dishEditorFields(d)}<label>分类</label><select id="category" aria-label="分类">${cats.map((x, i) => `<option value="${i}" ${i === d.c ? 'selected' : ''}>${x}</option>`).join('')}</select><label>建议搭配或用时</label><input id="side" value="${esc(d.a)}" placeholder="例如 杏鲍菇、四季豆">${prepEdit(d)}<label>预计冷冻表现</label><select id="freeze" aria-label="预计冷冻表现">${[5, 4, 3, 2, 1].map((i) => `<option value="${i}" ${(d.f || 3) === i ? 'selected' : ''}>${'★'.repeat(i)}</option>`).join('')}</select><label>食材与做法</label><textarea id="recipe" placeholder="写下你的独家配方…">${esc(d.note)}</textarea><div class="row"><button id="dishSave" class="dark">保存菜品</button>${id ? `<button class="warn" type="button" onclick="removeDish('${id}')">删除此菜</button>` : ''}</div></form>`,
  );
  loadDishPhotos($('modal'));
}
async function storeDish(id) {
  let n = val('dishName');
  if (!n) return;
  let d = {
    id: id || 'U' + Date.now(),
    n,
    c: +val('category'),
    a: val('side'),
    note: val('recipe'),
    f: +val('freeze'),
    ...prepEditValue(),
  };
  if (!(await saveDishWithPhoto(d, dishEditor))) return;
  closePop();
  go(0);
  cat = 6;
  render();
  msg('菜品已保存');
}
function removeDish(id) {
  if (!confirm('删除这道菜及其评价？已记的日记会保留。')) return;
  const cover = get(id)?.cover;
  const prev = {
    user: db.user,
    fav: db.fav,
    basket: { ...db.basket },
    reviews: { ...db.reviews },
    energy: { ...db.energy },
  };
  db.user = db.user.filter((x) => x.id !== id);
  db.fav = db.fav.filter((i) => i !== id);
  delete db.basket[id];
  delete db.reviews[id];
  delete db.energy[id];
  if (!persist()) {
    Object.assign(db, prev);
    alert('没能删除，请刷新后再试。');
    return;
  }
  if (cover) photoStore('delete', cover).catch(() => {});
  closePop();
  render();
}
function order() {
  let items = Object.keys(db.basket).filter((id) => get(id));
  $('content').innerHTML =
    `${orderTabs(7)}<h2>点菜单</h2>${items.length ? photoNote() : ''}<p class="muted">复制点菜单会带上菜名、份数和点菜备注。日记、评分和热量都不会分享。</p><div class="box">${items.length ? items.map((id) => `<div class="row chosen-dish">${dishPicture(get(id), 'thumb')}<b>${esc(get(id).n)}</b><div class="sub"><button aria-label="减少一份" onclick="add('${id}',-1)">−</button>${db.basket[id]}<button aria-label="增加一份" onclick="add('${id}')">＋</button></div></div>`).join('') + `<label>点菜备注</label><textarea id="request" placeholder="有忌口或希望搭配的蔬菜，可以写在这里" oninput="db.request=this.value">${esc(db.request)}</textarea><div class="row wrap"><button class="dark" onclick="copyOrder()">复制点菜单</button><button onclick="if(confirm('清空点菜单？')){db.basket={};db.request='';save()}">清空</button></div>` : '点菜单还是空的，去菜单选几道喜欢的菜吧。'}</div><section class="box wk-wishes"><h3>这周想吃什么</h3><p class="muted">和朋友商量午餐时，可以只发想吃的菜名。每道菜只列一次，不带份数和备注，最后由做饭的人定。</p><div class="row wrap">${items.length?'<button class="on" onclick="lunchCopyText(\'wishes\')">只复制想吃的菜</button>':''}<button class="link" onclick="go(6)">安排一周午餐${icon('next')}</button></div></section><button class="on" onclick="go(0)">继续选菜</button><div class="box"><h3>分享自创菜</h3><p class="muted">导出菜名、分类、配菜和预计冷冻表现。照片、私人做法、日记和评价不导出。对方在自己的页面导入即可。</p><button class="on" onclick="exportMenu()">导出菜单</button><label>导入菜单文件</label><input type="file" accept=".json" onchange="importMenu(this.files[0])"></div>`;
  loadDishPhotos();
}
async function copyOrder() {
  let t =
    '今天想吃 🍚\n' +
    Object.entries(db.basket)
      .map(([id, n]) => get(id).n + ' × ' + n)
      .join('\n') +
    '\n' +
    val('request');
  save();
  try {
    await navigator.clipboard.writeText(t);
    msg('已复制，可以发给做饭的人啦');
  } catch {
    pop('长按复制点菜单', '<textarea id="clip" style="height:220px">' + esc(t) + '</textarea>');
    $('clip').select();
  }
}
function exportMenu() {
  if (!db.user.length) return msg('还没有自创菜');
  let a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(db.user.map(({ n, c, a, f }) => ({ n, c, a, f })))], {
      type: 'application/json',
    }),
  );
  a.download = 'Kitchen-menu.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
async function importMenu(file) {
  if (!file) return;
  try {
    if (file.size > 500000) throw Error();
    let m = JSON.parse(await file.text());
    if (
      !Array.isArray(m) ||
      !m.every(
        (x) =>
          typeof x.n === 'string' &&
          x.n.trim() &&
          typeof x.a === 'string' &&
          Number.isInteger(x.c) &&
          cats[x.c] &&
          [1, 2, 3, 4, 5].includes(x.f),
      )
    )
      throw Error();
    let stamp = Date.now(),
      i = 0;
    for (let { n, c, a, f } of m)
      if (!all().some((d) => d.n === n)) db.user.unshift({ n, c, a, f, id: 'U' + stamp + 'x' + i++ });
    save();
    msg('新增 ' + i + ' 道菜，已跳过同名菜');
  } catch {
    msg('请使用本网站导出的菜单文件');
  }
}

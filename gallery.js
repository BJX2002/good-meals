'use strict';
// Sprite order is checked against the menu at build time. No guessing from the dish name.
const platePositions = new Map();
pictureSheets.forEach((sheet, atlas) => {
  sheet.forEach((id, index) => platePositions.set(id, { atlas, index, size: Math.sqrt(sheet.length) }));
});
const plateColors = [
  '#f5e6c9',
  '#e3ecdd',
  '#fce3cf',
  '#e1ecdb',
  '#feeace',
  '#f8e9cd',
  '#f9dfcf',
  '#f5dfd3',
  '#dfece6',
];
const sideNote = '图片仅供参考，配菜以当天为准，可能会用冷冻蔬菜。';
let compactMenu = false;
function photoNote(allowToggle = false) {
  return `<div class="gallery-note"><span>${icon('image')}<span class="notice-text">${sideNote}</span></span>${allowToggle ? `<button type="button" id="galleryToggle" onclick="toggleGallery()">${compactMenu ? '看大图' : '看小图'}</button>` : ''}</div>`;
}
function toggleGallery() {
  compactMenu = !compactMenu;
  $('galleryToggle').textContent = compactMenu ? '看大图' : '看小图';
  cards();
}
function dishCaption(d) {
  if (!d.a) return esc(cats[d.c]);
  const kind = /^\d+\s*分钟/.test(d.a)
    ? '参考用时'
    : ['F01', 'F02', 'F03', 'X03', 'X04'].includes(d.id)
      ? '做法提示'
      : d.id === 'R01'
        ? ''
        : '搭配建议';
  return (kind ? `<span>${kind}</span> ` : '') + esc(d.a);
}
function plateURL(atlas) {
  if (!atlas) return basePhotos();
  return (
    window.OfflineData?.gallery?.[atlas - 1] || 'dishes/plate-' + String(atlas).padStart(2, '0') + '.webp'
  );
}
function dishPicture(d, type = 'tile', eager = false) {
  const tile = platePositions.get(d.id);
  const big = type === 'detail';
  const cls = big ? 'hero-plate' : type === 'tile' ? 'pic' : 'small-plate';
  const label = tile ? '示意图' : d.cover ? '我的照片' : '自创菜';
  const back = plateColors[tile ? tile.index : 1];
  const position = tile
    ? `style="--dim:${tile.size * 100}%;--x:${-(tile.index % tile.size) * 100}%;--y:${-Math.floor(tile.index / tile.size) * 100}%"`
    : '';
  const source = tile
    ? window.OfflineData
      ? 'data-atlas="' + tile.atlas + '"'
      : 'src="' + plateURL(tile.atlas) + '"'
    : '';
  const picture = tile
    ? `<img class="plate-atlas" alt="" decoding="async" ${eager || big ? '' : 'loading="lazy"'} ${source} ${position}>`
    : `<img class="my-dish" alt="" src="bowl.svg" ${d.cover ? 'data-dish-photo="' + esc(d.cover) + '"' : ''}>`;
  const art = `<span class="plate-mask">${picture}</span>${type === 'thumb' || type === 'option' ? '' : '<span class="photo-label">' + label + '</span>'}`;
  if (type === 'option')
    return `<span class="small-plate" aria-hidden="true" style="--bg:${back}">${art}</span>`;
  return big
    ? `<div class="${cls}" style="--bg:${back}" role="img" aria-label="${esc(d.n)}，${label}">${art}</div>`
    : `<button type="button" class="${cls}" style="--bg:${back}" aria-label="查看${esc(d.n)}" onclick="detail('${d.id}')">${art}</button>`;
}
function loadDishPhotos(root = document) {
  for (const img of root.querySelectorAll('[data-atlas]')) img.src = plateURL(+img.dataset.atlas);
  for (const img of root.querySelectorAll('[data-dish-photo]')) {
    photoStore('get', img.dataset.dishPhoto)
      .then((src) => {
        if (!img.isConnected) return;
        if (!src?.startsWith('data:image/jpeg;base64,')) throw Error('Missing cover');
        img.src = src;
        img.classList.add('has-cover');
      })
      .catch(() => {
        if (!img.isConnected) return;
        const badge = img.parentElement.parentElement.querySelector('.photo-label');
        if (badge) badge.textContent = '暂无照片';
      });
  }
}
let dishEditor;
function dishEditorFields(d) {
  dishEditor = { id: d.id || '', old: d.cover, cover: null, busy: false };
  return `<div class="dish-editor">
  <div class="dish-preview" id="dishPreview"><img alt="菜品预览" class="my-dish" src="bowl.svg" ${d.cover ? 'data-dish-photo="' + esc(d.cover) + '"' : ''}></div>
  <div><div class="cover-actions">
  <button type="button" class="on" onclick="$('dishUpload').click()">选择照片</button>
  <button type="button" class="link" id="dishRemove" ${d.cover ? '' : 'hidden'} onclick="resetDishPhoto()">移除</button></div>
  <input id="dishUpload" type="file" accept="image/*" hidden onchange="readDishPhoto(this)">
  <small id="dishPhotoHint" role="status">选填，只在本机保存小图。</small></div></div>`;
}
function resetDishPhoto() {
  if (dishEditor.busy) return;
  dishEditor.cover = '';
  $('dishPreview').innerHTML = '<img class="my-dish" src="bowl.svg" alt="暂无照片">';
  $('dishRemove').hidden = true;
  $('dishPhotoHint').textContent = '选填，只在本机保存小图。';
  $('dishUpload').value = '';
}
async function readDishPhoto(input) {
  const file = input.files?.[0],
    editor = dishEditor;
  if (!file || editor.busy) return;
  const hint = $('dishPhotoHint'),
    saveBtn = $('dishSave');
  editor.busy = true;
  saveBtn.disabled = input.disabled = true;
  hint.textContent = '正在处理照片…';
  try {
    const photo = await getPhoto(file);
    if (editor !== dishEditor || !input.isConnected) return;
    editor.cover = canvasPhoto(photo, 720).toDataURL('image/jpeg', 0.82);
    const img = new Image();
    img.alt = '菜品预览';
    img.className = 'my-dish has-cover';
    img.src = editor.cover;
    $('dishPreview').replaceChildren(img);
    $('dishRemove').hidden = false;
    hint.textContent = '保存菜品后，小图会留在本机。';
  } catch {
    hint.textContent = '照片没能读取，请换一张 32 MB 内的 JPG 或 PNG。';
  } finally {
    editor.busy = false;
    input.value = '';
    saveBtn.disabled = input.disabled = false;
  }
}
async function saveDishWithPhoto(d, editor) {
  if (!editor || editor.busy) return false;
  const saveBtn = $('dishSave'),
    hint = $('dishPhotoHint');
  const added = editor.cover ? 'dish-' + d.id + '-' + Date.now() : '';
  let written = false,
    committed = false;
  try {
    editor.busy = saveBtn.disabled = true;
    if (added) {
      await photoStore('put', added, editor.cover);
      written = true;
      if (editor !== dishEditor || !$('modal').open || !saveBtn.isConnected) return false;
      d.cover = added;
    } else if (editor.cover === null && editor.old) d.cover = editor.old;
    const previous = db.user;
    db.user = [d, ...previous.filter((item) => item.id !== d.id)];
    if (!persist()) {
      db.user = previous;
      hint.textContent = '没能保存。请检查浏览器存储空间，或刷新页面后再试。';
      return false;
    }
    committed = true;
    if (editor.old && editor.old !== d.cover) photoStore('delete', editor.old).catch(() => {});
    return true;
  } catch {
    hint.textContent = '无法保存照片，请检查存储空间，或移除图片后再试。';
    return false;
  } finally {
    if (written && !committed) photoStore('delete', added).catch(() => {});
    editor.busy = saveBtn.disabled = false;
  }
}

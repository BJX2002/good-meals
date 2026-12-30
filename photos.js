'use strict';
const makeCanvas = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas;
};
function canvasPhoto(source, max = 1600, angle = 0, region = null) {
  const srcW = source.naturalWidth || source.videoWidth || source.width;
  const srcH = source.naturalHeight || source.videoHeight || source.height;
  const [x, y, w, h] = region || [0, 0, srcW, srcH];
  if (!w || !h) throw new Error('没有读到图片内容');
  const scale = Math.min(1, max / Math.max(w, h));
  const swap = angle % 180 !== 0;
  const canvas = makeCanvas((swap ? h : w) * scale, (swap ? w : h) * scale);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, x, y, w, h, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
  return canvas;
}
async function readImage(source) {
  const img = new Image();
  img.decoding = 'async';
  return await new Promise((resolve, reject) => {
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片无法读取，请改用 JPG、PNG 或 WebP。'));
    img.src = source;
  });
}
async function getPhoto(file) {
  if (!file || !file.size || file.size > 32 * 1024 * 1024) throw new Error('请选择一张 32 MB 以内的照片。');
  if (
    (file.type && !/^image\/(jpeg|pjpeg|jpg|png|webp|gif|bmp|avif|heic|heif|x-png)$/i.test(file.type)) ||
    (!file.type && !/\.(jpe?g|png|webp|heic|heif|gif|avif|bmp)$/i.test(file.name))
  )
    throw new Error('请选择照片文件，例如 JPG 或 PNG。');
  const url = URL.createObjectURL(file);
  try {
    const img = await readImage(url);
    if (img.naturalWidth < 48 || img.naturalHeight < 48)
      throw new Error('图片尺寸太小，请换一张更清楚的照片。');
    return canvasPhoto(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Only reduced JPEG thumbnails are persisted and only after explicit Save.
function photoStore(action, id, data) {
  return new Promise((resolve, reject) => {
    let open;
    try {
      open = indexedDB.open('goodmeals-images', 1);
    } catch (e) {
      reject(e);
      return;
    }
    open.onupgradeneeded = () => open.result.createObjectStore('photos');
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('browser storage busy'));
    open.onsuccess = () => {
      const connection = open.result;
      try {
        const tx = connection.transaction('photos', action === 'get' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('photos');
        const request =
          action === 'put' ? store.put(data, id) : action === 'delete' ? store.delete(id) : store.get(id);
        tx.oncomplete = () => {
          connection.close();
          resolve(request.result);
        };
        tx.onabort = () => {
          connection.close();
          reject(tx.error);
        };
        tx.onerror = () => {
          connection.close();
          reject(tx.error);
        };
      } catch (e) {
        connection.close();
        reject(e);
      }
    };
  });
}
function showThumbnails() {
  for (const btn of document.querySelectorAll('[data-photo]')) {
    photoStore('get', btn.dataset.photo)
      .then((data) => {
        if (!btn.isConnected) return;
        if (!data?.startsWith('data:image/jpeg;base64,')) {
          btn.disabled = true;
          btn.setAttribute('aria-label', '缩略图不可用');
          return;
        }
        const img = new Image();
        img.src = data;
        img.alt = '';
        btn.replaceChildren(img);
        btn.onclick = () => viewPhoto(data);
      })
      .catch(() => {
        btn.disabled = true;
        btn.setAttribute('aria-label', '缩略图不可用');
      });
  }
}
function viewPhoto(src) {
  const dialog = $('viewer');
  dialog.innerHTML = `<button type="button" class="icon-btn" aria-label="关闭大图" onclick="$('viewer').close()">${icon('close')}</button>`;
  const img = new Image();
  img.src = src;
  img.alt = '记录照片';
  dialog.append(img);
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => dialog.replaceChildren();
  dialog.showModal();
}
const basePhotos = () => window.OfflineData?.menu || 'menu.webp';
async function samplePhoto(mode) {
  if (mode === 'plate') {
    const img = await readImage(basePhotos());
    return canvasPhoto(img, 800, 0, [0, 0, img.naturalWidth / 3, img.naturalHeight / 3]);
  }
  // The example is rendered as ordinary pixels and goes through both OCR networks.
  const canvas = makeCanvas(920, 695),
    ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4efdf';
  ctx.fillRect(0, 0, 920, 695);
  ctx.translate(48, 40);
  const font = '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 824, 615);
  ctx.fillStyle = '#1c211e';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 824, 615);
  ctx.font = 'bold 47px ' + font;
  ctx.fillText('营养成分表', 32, 74);
  const rows = [
    ['项目', '每100克', 'NRV%'],
    ['能量', '2150 千焦', '26%'],
    ['蛋白质', '6.8 克', '11%'],
    ['脂肪', '27.6 克', '46%'],
    ['碳水化合物', '58.0 克', '19%'],
    ['钠', '230 毫克', '12%'],
    ['净含量 60 克'],
  ];
  rows.forEach((row, i) => {
    ctx.fillRect(0, 100 + i * 73, 824, i < 2 || i === 6 ? 5 : 1);
    ctx.font = (i === 1 ? 'bold ' : '') + '34px ' + font;
    row.forEach((v, j) => ctx.fillText(v, [32, 357, 664][j], 151 + 73 * i));
  });
  return canvas;
}
let inference = null,
  engineTimer,
  taskSeq = 0;
function endEngine() {
  clearTimeout(engineTimer);
  if (inference) {
    inference.worker.terminate();
    for (const link of Object.values(inference.files || {})) URL.revokeObjectURL(link);
    inference = null;
  }
}
function makeEngine(mode) {
  // The offline document materializes only the files the chosen tool needs.
  const files = window.OfflineData?.filesFor(mode) || null;
  const worker = new Worker(files?.['worker.js'] || 'vision/worker.js?v=order10');
  return { mode, worker, files };
}
function analyzePhoto(canvas, mode, progress, focus=false) {
  clearTimeout(engineTimer);
  if (inference && (inference.mode !== mode || inference.active)) endEngine();
  if (!inference) inference = makeEngine(mode);
  const current = inference;
  current.active = true;
  const ticket = ++taskSeq;
  const w = canvas.width,
    h = canvas.height;
  const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  return new Promise((resolve, reject) => {
    const active = () => inference === current && current.active && ticket === taskSeq;
    function failed() {
      if (!active()) return;
      endEngine();
      reject(new Error('无法完成本机识别。可重新尝试，或直接手动填写。'));
    }
    // A suspended phone or background tab can jump several minutes on resume.
    // Count only foreground time with no progress, and ignore obsolete workers.
    let idle = 0, last = 0;
    const checkIdle = () => {
      if (!active()) return;
      const now = Date.now();
      if (!document.hidden) idle += Math.min(10000, Math.max(0, now-last));
      last = now;
      if (idle >= 120000) return failed();
      engineTimer = setTimeout(checkIdle, 10000);
    };
    const watchdog = () => {
      clearTimeout(engineTimer);
      idle = 0;
      last = Date.now();
      engineTimer = setTimeout(checkIdle, 10000);
    };
    watchdog();
    current.worker.onmessage = ({ data }) => {
      if (data.ticket !== ticket || !active()) return;
      watchdog();
      if (data.failed) return failed();
      if (data.result) {
        clearTimeout(engineTimer);
        current.active = false;
        engineTimer = setTimeout(endEngine, 120000);
        resolve(data.result);
        return;
      }
      progress(data.stage, data.done, data.total);
    };
    current.worker.onerror = failed;
    current.worker.onmessageerror = failed;
    current.worker.postMessage({ mode, im: { w, h, data }, ticket, focus, files: current.files }, [data.buffer]);
  });
}

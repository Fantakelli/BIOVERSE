// Загрузка GLB для Anatomy Lab: прогресс, таймаут, понятные коды ошибок и кэш на устройстве.
// Модуль не зависит от Three.js, поэтому его можно загружать и проверять отдельно.

const CACHE_NAME = 'bioverse-models-v1';

export class ModelLoadError extends Error {
  /** code: offline | network | http | timeout | format | webgl | parse | context-lost */
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'ModelLoadError';
    this.code = code;
    Object.assign(this, extra);
  }
}

/** Абсолютный адрес модели; version добавляется, чтобы обновлённая модель не бралась из старого кэша. */
export function modelUrl(path, version) {
  const url = new URL(path, document.baseURI);
  url.hash = '';
  if (version) url.searchParams.set('v', String(version));
  return url.href;
}

/** Экономный режим: «Экономия трафика» или медленная сеть — модель не грузится сама. */
export function shouldAskBeforeLoading() {
  const c = typeof navigator !== 'undefined' ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection) : null;
  if (!c) return false;
  return Boolean(c.saveData) || ['slow-2g', '2g'].includes(c.effectiveType);
}

async function openCache() {
  try {
    return 'caches' in globalThis ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null;
  }
}

/** Есть ли модель в кэше устройства (тогда она откроется и без интернета). */
export async function isModelCached(url) {
  const cache = await openCache();
  if (!cache) return false;
  try {
    return Boolean(await cache.match(url));
  } catch {
    return false;
  }
}

/**
 * Скачивает GLB. onProgress(loaded, total, fromCache); total берётся из expectedBytes,
 * потому что при сжатии на сервере Content-Length бывает меньше реального размера.
 * Возвращает { buffer, fromCache }.
 */
export async function fetchModel(url, { onProgress, expectedBytes = 0, timeoutMs = 45000, signal } = {}) {
  const cache = await openCache();
  let response = null;
  let fromCache = false;
  if (cache) {
    try {
      response = (await cache.match(url)) || null;
      fromCache = Boolean(response);
    } catch {
      response = null;
    }
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
  const onAbort = () => ctrl.abort('cancel');
  if (signal) signal.addEventListener('abort', onAbort);

  try {
    if (!response) {
      try {
        response = await fetch(url, { signal: ctrl.signal });
      } catch (e) {
        if (ctrl.signal.reason === 'timeout') throw new ModelLoadError('timeout', 'Сервер слишком долго не отвечает');
        if (ctrl.signal.reason === 'cancel') throw new ModelLoadError('cancel', 'Загрузка отменена');
        throw new ModelLoadError(navigator.onLine === false ? 'offline' : 'network', 'Не удалось связаться с сервером');
      }
      if (!response.ok) throw new ModelLoadError('http', `Сервер вернул ${response.status}`, { status: response.status });
    }

    const header = Number(response.headers.get('content-length')) || 0;
    const total = expectedBytes || header;
    const chunks = [];
    let loaded = 0;
    if (response.body && response.body.getReader) {
      const reader = response.body.getReader();
      for (;;) {
        let r;
        try {
          r = await reader.read();
        } catch {
          if (ctrl.signal.reason === 'timeout') throw new ModelLoadError('timeout', 'Загрузка прервана по времени');
          throw new ModelLoadError(navigator.onLine === false ? 'offline' : 'network', 'Соединение прервано во время загрузки');
        }
        if (r.done) break;
        chunks.push(r.value);
        loaded += r.value.byteLength;
        if (onProgress) onProgress(loaded, total, fromCache);
      }
    } else {
      const ab = await response.arrayBuffer();
      chunks.push(new Uint8Array(ab));
      loaded = ab.byteLength;
      if (onProgress) onProgress(loaded, total || loaded, fromCache);
    }

    const bytes = new Uint8Array(loaded);
    let off = 0;
    for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
    // Сигнатура GLB: «glTF». Иначе сервер отдал не модель (например, страницу 404).
    if (bytes.length < 20 || bytes[0] !== 0x67 || bytes[1] !== 0x6c || bytes[2] !== 0x54 || bytes[3] !== 0x46) {
      if (cache && fromCache) cache.delete(url).catch(() => {});
      throw new ModelLoadError('format', 'Файл не является 3D-моделью GLB');
    }
    if (cache && !fromCache) {
      cache.put(url, new Response(bytes.slice(), { headers: { 'content-type': 'model/gltf-binary', 'content-length': String(bytes.length) } })).catch(() => {});
    }
    return { buffer: bytes.buffer, fromCache };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/** Проверка поддержки WebGL до загрузки тяжёлых файлов. */
export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

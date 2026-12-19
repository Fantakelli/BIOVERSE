// Ядро 3D-просмотра Anatomy Lab на Three.js. Подгружается лениво (отдельный чанк), чтобы каталог оставался лёгким.
// Здесь используются только перечисленные импорты: сборщик выбросит всё остальное из Three.js.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Vector2, Vector3, Box3, Sphere, Raycaster, Color,
  DirectionalLight, PMREMGenerator, TOUCH, REVISION,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fetchModel, ModelLoadError } from './loader.js';

const HIGHLIGHT = 0xd5a66c; // Earth Brown из палитры BIOVERSE
const DIM = 0.5;            // затемнение невыбранных частей
const TAP_MAX_MOVE = 8;     // пикселей: больше — это вращение, а не нажатие
const TAP_MAX_MS = 500;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

export class AnatomyViewer {
  /**
   * @param {HTMLElement} container блок с заданной высотой, в который добавляется canvas
   * @param {{onSelect?:(id:string|null, source:string)=>void, onContextLost?:()=>void}} [handlers]
   */
  constructor(container, handlers = {}) {
    this.el = container;
    this.handlers = handlers;
    this.parts = new Map();      // structureId -> { meshes:[], layer }
    this.meshes = [];
    this.layer = null;
    this.selected = null;
    this.frames = 0;
    this._raf = 0;
    this._activeUntil = 0;
    this._anim = null;
    this._disposed = false;
    this._pointers = new Map();
    this._tap = null;

    let renderer;
    try {
      renderer = new WebGLRenderer({ antialias: window.devicePixelRatio <= 1.5, alpha: true, powerPreference: 'low-power' });
    } catch (e) {
      throw new ModelLoadError('webgl', 'WebGL недоступен на этом устройстве');
    }
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // выше 2 на телефонах — только лишняя нагрузка
    renderer.setClearColor(0x000000, 0);
    this.canvas = renderer.domElement;
    this.canvas.className = 'viewer__canvas';
    this.canvas.style.touchAction = 'none'; // жесты на модели не должны прокручивать страницу
    this.el.appendChild(this.canvas);
    this.el.dataset.engine = String(REVISION);
    this.el.__viewer = this; // точка доступа для автоматических проверок
    this.el.dataset.selected = '';

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(38, 1, 0.01, 50);
    try {
      const pmrem = new PMREMGenerator(renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      /* без окружения останется только направленный свет */
    }
    const key = new DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 2.5);
    this.scene.add(key);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.screenSpacePanning = true;
    this.controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }; // один палец — вращение, два — масштаб и сдвиг
    this.controls.autoRotateSpeed = 1.4;
    this.controls.addEventListener('change', () => this.requestRender());
    this.controls.addEventListener('start', () => { this._activeUntil = Infinity; this.requestRender(); });
    this.controls.addEventListener('end', () => { this._activeUntil = performance.now() + 1600; this.requestRender(); });

    this.raycaster = new Raycaster();
    this._onDown = (e) => this._pointerDown(e);
    this._onUp = (e) => this._pointerUp(e);
    this._onCancel = (e) => { this._pointers.delete(e.pointerId); this._tap = null; };
    this.canvas.addEventListener('pointerdown', this._onDown);
    this.canvas.addEventListener('pointerup', this._onUp);
    this.canvas.addEventListener('pointercancel', this._onCancel);
    this._onLost = (e) => { e.preventDefault(); if (this.handlers.onContextLost) this.handlers.onContextLost(); };
    this._onRestored = () => this.requestRender();
    this.canvas.addEventListener('webglcontextlost', this._onLost);
    this.canvas.addEventListener('webglcontextrestored', this._onRestored);

    this._ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    if (this._ro) this._ro.observe(this.el);
    this._onVis = () => { if (!document.hidden) this.requestRender(); };
    document.addEventListener('visibilitychange', this._onVis);
    this.resize();
  }

  /** Скачивает (или берёт из кэша) и разбирает GLB. */
  async load(url, { onProgress, expectedBytes } = {}) {
    const { buffer, fromCache } = await fetchModel(url, { onProgress, expectedBytes });
    if (this._disposed) return { fromCache };
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(buffer, '', resolve, (err) => reject(new ModelLoadError('parse', (err && err.message) || 'Не удалось разобрать модель')));
    });
    if (this._disposed) return { fromCache };
    this._mount(gltf.scene);
    return { fromCache };
  }

  _mount(root) {
    this.root = root;
    this.scene.add(root);
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      // у каждой части свой материал, чтобы подсветка не затрагивала остальные
      obj.material = obj.material.clone();
      obj.userData.base = { color: obj.material.color.clone(), emissive: obj.material.emissive ? obj.material.emissive.clone() : new Color(0x000000), ei: obj.material.emissiveIntensity ?? 1 };
      const info = this._structureInfo(obj);
      if (!info) return;
      obj.userData.structureId = info.structure;
      obj.userData.layer = info.layer;
      if (!this.parts.has(info.structure)) this.parts.set(info.structure, { meshes: [], layer: info.layer });
      this.parts.get(info.structure).meshes.push(obj);
      this.meshes.push(obj);
    });
    const box = new Box3().setFromObject(root);
    this.sphere = box.getBoundingSphere(new Sphere());
    this.fit();
    this.requestRender();
  }

  /** Идёт вверх по иерархии, пока не найдёт узел с extras.structure (GLTFLoader кладёт extras в userData). */
  _structureInfo(obj) {
    for (let o = obj; o; o = o.parent) {
      if (o.userData && o.userData.structure) return { structure: o.userData.structure, layer: o.userData.layer || null };
    }
    return null;
  }

  /** Ставит камеру так, чтобы модель целиком помещалась в кадр (с учётом узкого портретного экрана). */
  fit() {
    const s = this.sphere;
    if (!s) return;
    const fov = (this.camera.fov * Math.PI) / 180;
    const aspect = this.camera.aspect || 1;
    const hFov = 2 * Math.atan(Math.tan(fov / 2) * Math.min(aspect, 1));
    this.baseDistance = (s.radius / Math.sin(Math.min(fov, hFov) / 2)) * 0.92;
    this.controls.minDistance = s.radius * 0.35;
    this.controls.maxDistance = this.baseDistance * 2.4;
    const dir = new Vector3(0.95, 0.28, 0.6).normalize(); // три четверти спереди-сбоку: волк смотрит в сторону +Z
    this.controls.target.copy(s.center);
    this.camera.position.copy(s.center).addScaledVector(dir, this.baseDistance);
    this.camera.near = Math.max(this.baseDistance / 100, 0.005);
    this.camera.far = this.baseDistance * 20;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  resetView() {
    if (!this.sphere) return;
    const s = this.sphere;
    const dir = new Vector3(0.95, 0.28, 0.6).normalize();
    this._tween(s.center.clone(), s.center.clone().addScaledVector(dir, this.baseDistance));
  }

  /** Плавное перемещение камеры к новой точке и позиции. */
  _tween(targetTo, positionTo, ms = 420) {
    const t0 = performance.now();
    const targetFrom = this.controls.target.clone();
    const posFrom = this.camera.position.clone();
    this._anim = (now) => {
      const k = easeInOut(Math.min(1, (now - t0) / ms));
      this.controls.target.lerpVectors(targetFrom, targetTo, k);
      this.camera.position.lerpVectors(posFrom, positionTo, k);
      if (k >= 1) this._anim = null;
    };
    this.requestRender();
  }

  /** Показывает только части выбранного слоя. null — показать все. Сбрасывает выбор, если он вне слоя. */
  setLayer(layerId) {
    this.layer = layerId;
    for (const m of this.meshes) m.visible = !layerId || m.userData.layer === layerId;
    if (this.selected && layerId && this.parts.get(this.selected) && this.parts.get(this.selected).layer !== layerId) this.select(null, 'layer');
    this.requestRender();
  }

  setVisible(flag) {
    if (this.root) this.root.visible = flag;
    this.requestRender();
  }

  hasLayer(layerId) {
    for (const p of this.parts.values()) if (p.layer === layerId) return true;
    return false;
  }

  /** Подсвечивает структуру; остальные затемняются. source: 'tap' | 'list' | 'layer' | 'api'. */
  select(structureId, source = 'api') {
    const id = structureId && this.parts.has(structureId) ? structureId : null;
    this.selected = id;
    this.el.dataset.selected = id || '';
    for (const m of this.meshes) {
      const b = m.userData.base;
      const mat = m.material;
      if (!id) {
        mat.color.copy(b.color);
        mat.emissive.copy(b.emissive);
        mat.emissiveIntensity = b.ei;
      } else if (m.userData.structureId === id) {
        mat.color.copy(b.color);
        mat.emissive.setHex(HIGHLIGHT);
        mat.emissiveIntensity = 0.55;
      } else {
        mat.color.copy(b.color).multiplyScalar(DIM);
        mat.emissive.copy(b.emissive);
        mat.emissiveIntensity = b.ei;
      }
    }
    if (id && source === 'list') this.focusOn(id);
    if (this.handlers.onSelect) this.handlers.onSelect(id, source);
    this.requestRender();
  }

  /** Плавно сдвигает центр вращения к выбранной структуре. */
  focusOn(structureId) {
    const part = this.parts.get(structureId);
    if (!part) return;
    const box = new Box3();
    for (const m of part.meshes) box.expandByObject(m);
    const c = box.getCenter(new Vector3());
    const offset = this.camera.position.clone().sub(this.controls.target);
    this._tween(c, c.clone().add(offset.multiplyScalar(0.9)));
  }

  /**
   * Экранные координаты центра структуры (клиентские пиксели). index — номер части внутри структуры
   * (например, левая кость из пары); без него берётся вся структура. Нужно для автоматических проверок.
   */
  screenPointOf(structureId, index = null) {
    const part = this.parts.get(structureId);
    if (!part) return null;
    const box = new Box3();
    const list = index === null ? part.meshes : [part.meshes[index]].filter(Boolean);
    for (const m of list) box.expandByObject(m);
    this.camera.updateMatrixWorld();
    const c = box.getCenter(new Vector3()).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((c.x + 1) / 2) * r.width, y: r.top + ((1 - c.y) / 2) * r.height };
  }

  /** Какая структура видна в точке экрана (клиентские координаты) — или null. */
  pickAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const ndc = new Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = this.meshes.filter((m) => m.visible);
    const hits = this.raycaster.intersectObjects(targets, false);
    return hits.length ? hits[0].object.userData.structureId : null;
  }

  // --- жесты: короткое нажатие без движения выбирает часть; перемещение — вращение (OrbitControls) ---
  _pointerDown(e) {
    this._pointers.set(e.pointerId, true);
    if (this._pointers.size === 1) this._tap = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false };
    else if (this._tap) this._tap.multi = true;
  }

  _pointerUp(e) {
    const tap = this._tap;
    this._pointers.delete(e.pointerId);
    if (this._pointers.size === 0) this._tap = null;
    if (!tap || tap.multi) return;
    const moved = Math.hypot(e.clientX - tap.x, e.clientY - tap.y);
    if (moved > TAP_MAX_MOVE || performance.now() - tap.t > TAP_MAX_MS) return;
    const id = this.pickAt(e.clientX, e.clientY);
    this.select(id === this.selected ? null : id, 'tap'); // повторное нажатие на ту же часть снимает выбор
  }

  setAutoRotate(flag) {
    this.controls.autoRotate = Boolean(flag);
    this.el.dataset.autorotate = flag ? '1' : '0';
    this.requestRender();
  }

  resize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h || this._disposed) return;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  /** Отрисовка по требованию: цикл работает только пока идёт жест, инерция или анимация — это экономит батарею. */
  requestRender() {
    if (this._disposed || this._raf) return;
    this._raf = requestAnimationFrame((now) => this._tick(now));
  }

  _tick(now) {
    this._raf = 0;
    if (this._disposed) return;
    if (document.hidden) return;
    if (this._anim) this._anim(now);
    const moving = this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frames += 1;
    this.el.dataset.frames = String(this.frames);
    if (moving || this._anim || this.controls.autoRotate || now < this._activeUntil) this.requestRender();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    if (this._ro) this._ro.disconnect();
    document.removeEventListener('visibilitychange', this._onVis);
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointercancel', this._onCancel);
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    this.controls.dispose();
    for (const m of this.meshes) {
      if (m.geometry) m.geometry.dispose();
      if (m.material) m.material.dispose();
    }
    if (this.scene.environment) this.scene.environment.dispose();
    this.renderer.dispose();
    if (this.renderer.forceContextLoss) this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

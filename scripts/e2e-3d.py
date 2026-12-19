#!/usr/bin/env python3
"""
Проверка Anatomy Lab в настоящем браузере (Chromium через Playwright).
Запуск:  python scripts/e2e-3d.py <папка со сборкой, например dist>
Если движок настоящий (Three.js), дополнительно проверяется, что на холсте реально нарисована модель.
Переменные: EXPECT_LAZY=1 — проверять, что 3D-модуль не грузится на главной; OUT=папка для снимков.
"""
import os, sys, io, json, time, threading, http.server, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'dist')
OUT = os.environ.get('OUT', 'e2e-out'); os.makedirs(OUT, exist_ok=True)
PORT = int(os.environ.get('PORT', '8771'))
BASE = f'http://127.0.0.1:{PORT}/'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT); h.log_message = lambda *a, **k: None
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), h).serve_forever, daemon=True).start()

results = []
def check(ok, msg):
    results.append((bool(ok), msg)); print(('ok  : ' if ok else 'FAIL: ') + msg, flush=True)

def lum_stats(png):
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert('L'); px = list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()); n = len(px)
    return {'bright': sum(1 for p in px if p > 120) / n, 'mean': sum(px) / n, 'px': px, 'size': im.size}

def diff(png_a, png_b):
    a, b = lum_stats(png_a), lum_stats(png_b)
    return sum(abs(x - y) for x, y in zip(a['px'], b['px'])) / len(a['px'])

def ready(pg, timeout=40000):
    pg.wait_for_function("document.querySelector('#viewer')?.dataset.state==='ready'||document.querySelector('#viewer')?.dataset.state==='error'", timeout=timeout)
    return pg.evaluate("document.querySelector('#viewer').dataset.state")

def new_ctx(b, w=360, h=740, **kw):
    return b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, **kw)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    # ---------- 1. главная не тянет 3D
    ctx = new_ctx(b); pg = ctx.new_page(); reqs = []; errs = []
    pg.on('request', lambda r: reqs.append(r.url)); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE); pg.wait_for_selector('.hero'); pg.goto(BASE + '#/catalog'); pg.wait_for_selector('.org-card'); pg.goto(BASE + '#/organism/wolf'); pg.wait_for_selector('.org-head')
    check(not any('.glb' in u for u in reqs), 'главная, каталог и страница организма не загружают 3D-модель')
    if os.environ.get('EXPECT_LAZY'):
        check(not any('viewer-core' in u for u in reqs), 'модуль 3D (viewer-core) не загружается, пока не открыта лаборатория')
    check('3D-модель' in pg.inner_text('.actions__hint'), 'страница волка сообщает о наличии 3D: «' + pg.inner_text('.actions__hint') + '»')

    # ---------- 2. список лаборатории
    pg.goto(BASE + '#/lab'); pg.wait_for_selector('.lab-row')
    check(pg.locator('.lab-row').first.inner_text().startswith('Волк') and pg.locator('.badge--3d').count() == 1, 'список лаборатории: волк первым, значок 3D один')
    check('1 из 17' in pg.inner_text('.callout'), 'список лаборатории: «3D-модель готова: 1 из 17»')
    pg.goto(BASE + '#/lab/saguaro'); pg.wait_for_selector('.viewer-stub')
    check('не подключена' in pg.inner_text('.viewer-stub') and pg.locator('#viewer').count() == 0, 'организм без модели: честная заглушка, просмотра нет')
    pg.goto(BASE + '#/lab/tyrannosaurus-rex'); pg.wait_for_selector('.viewer-stub'); pg.click('[data-layer="muscles"]')
    check(pg.locator('.struct').count() >= 1 and pg.locator('.cert').count() >= 1, 'вымерший вид: справочные слои и пометки достоверности на месте')

    # ---------- 3. волк: загрузка и состояние
    t0 = time.time(); pg.goto(BASE + '#/lab/wolf'); st = ready(pg); load_s = time.time() - t0
    box = pg.locator('#viewer'); engine = pg.evaluate("document.querySelector('#viewer-stage').dataset.engine")
    err_code = pg.evaluate("document.querySelector('#viewer').dataset.error||''")
    check(st == 'ready', f'3D-модель волка загрузилась ({load_s:.1f} с, движок {engine}){" ошибка: " + err_code if st != "ready" else ""}')
    if st == 'ready':
        check(pg.evaluate("document.querySelector('#viewer').dataset.layer") == 'skeleton', 'активный слой по умолчанию — «Скелет»')
        chips = pg.evaluate("[...document.querySelectorAll('#layer-chips .chip')].map(c=>[c.dataset.layer,c.className.includes('chip--ready')])")
        check(chips == [['external', False], ['skeleton', True], ['muscles', False], ['organs', False], ['circulatory', False], ['nervous', False]],
              f'статусы слоёв честные: готов только скелет {chips}')
        txt = pg.inner_text('.status-card')
        check('Готово в 3D: Скелет' in txt and 'В разработке' in txt and 'Мышцы' in txt, 'карточка состояния слоёв перечисляет готовые и разрабатываемые')
        check(pg.locator('.struct--btn').count() == 17, 'список скелета: 17 структур, все выбираются в 3D')
        sz = pg.evaluate("(()=>{const r=document.querySelector('.viewer__canvas').getBoundingClientRect();return [r.width,r.height]})()")
        check(sz[0] > 300 and sz[1] > 300, f'холст имеет нормальный размер {sz}')
        frames0 = int(pg.evaluate("document.querySelector('#viewer-stage').dataset.frames||0"))
        check(frames0 >= 1, f'выполнена отрисовка (кадров: {frames0})')

        real = engine != 'stub'
        shot0 = box.screenshot(); open(f'{OUT}/wolf-initial.png', 'wb').write(shot0)
        if real:
            s = lum_stats(shot0)
            check(0.005 < s['bright'] < 0.45, f'на холсте нарисована модель: светлых пикселей {s["bright"]*100:.1f}%, средняя яркость {s["mean"]:.0f}')
            check(s['mean'] > 40, 'изображение не чёрное (освещение работает)')
            check(s['bright'] < 0.9, 'изображение не засвечено')

        # ---------- 4. жесты: вращение и масштаб
        c = pg.evaluate("(()=>{const r=document.querySelector('.viewer__canvas').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        pg.mouse.move(c[0] - 60, c[1] + 120); pg.mouse.down(); pg.mouse.move(c[0] + 70, c[1] + 110, steps=8); pg.mouse.up(); pg.wait_for_timeout(900)
        shot1 = box.screenshot(); open(f'{OUT}/wolf-rotated.png', 'wb').write(shot1)
        if real:
            d = diff(shot0, shot1); check(d > 1.5, f'вращение жестом меняет изображение (среднее отличие {d:.1f})')
        sel_after_drag = pg.evaluate("document.querySelector('#viewer-stage').dataset.selected")
        check(sel_after_drag == '', 'перетаскивание (вращение) не выбирает часть по ошибке')
        pg.mouse.move(c[0], c[1]); pg.mouse.wheel(0, -500); pg.wait_for_timeout(700)
        shot2 = box.screenshot()
        if real:
            d2 = diff(shot1, shot2); check(d2 > 1.0, f'масштабирование колесом/щипком меняет изображение (отличие {d2:.1f})')
        pg.click('#v-reset'); pg.wait_for_timeout(800)
        if real:
            shot3 = box.screenshot(); d3 = diff(shot0, shot3); check(d3 < 6, f'«Сбросить вид» возвращает исходный ракурс (отличие {d3:.1f})')
        else:
            check(True, '«Сбросить вид» отработал без ошибок')

        # ---------- 5. выбор частей нажатием
        sp = pg.evaluate("(()=>{const p=document.getElementById('viewer-stage').__viewer.screenPointOf('skull');return p})()")
        pg.mouse.click(sp['x'], sp['y']); pg.wait_for_timeout(500)
        sel = pg.evaluate("document.querySelector('#viewer-stage').dataset.selected")
        check(sel == 'skull', f'нажатие на череп выбирает «skull» (получено «{sel}»)')
        check('Череп' in pg.inner_text('#info h2') and '20 зубов' in pg.inner_text('#info'), 'панель информации показывает название и описание черепа')
        check(pg.locator('.struct--btn.is-selected').count() == 1, 'выбранная структура отмечена в списке')
        if real:
            shot_sel = box.screenshot(); open(f'{OUT}/wolf-selected.png', 'wb').write(shot_sel)
            check(diff(shot0, shot_sel) > 0.8, 'подсветка выбранной части меняет изображение')
        sp2 = pg.evaluate("(()=>{const p=document.getElementById('viewer-stage').__viewer.screenPointOf('femur',0);return p})()")
        pg.mouse.click(sp2['x'], sp2['y']); pg.wait_for_timeout(400)
        sel = pg.evaluate("document.querySelector('#viewer-stage').dataset.selected")
        check(sel == 'femur', f'нажатие на бедро выбирает «femur» (получено «{sel}»)')
        pg.mouse.click(c[0] + 150, c[1] - 190) if False else pg.mouse.click(*(pg.evaluate("(()=>{const r=document.querySelector('.viewer__canvas').getBoundingClientRect();return [r.left+r.width*0.4,r.top+r.height*0.1]})()")))
        pg.wait_for_timeout(300)
        check(pg.evaluate("document.querySelector('#viewer-stage').dataset.selected") == '', 'нажатие на пустое место снимает выбор')
        # из списка
        pg.click('.struct--btn[data-struct="humerus"]'); pg.wait_for_timeout(700)
        check(pg.evaluate("document.querySelector('#viewer-stage').dataset.selected") == 'humerus' and 'Плечевая' in pg.inner_text('#info h2'), 'выбор из списка подсвечивает структуру и показывает описание')
        pg.click('#info-clear'); pg.wait_for_timeout(200)
        check(pg.evaluate("document.querySelector('#viewer-stage').dataset.selected") == '' and 'Нажмите на кость' in pg.inner_text('#info'), '«Снять выбор» работает')

        # ---------- 6. слои: честный статус
        pg.click('[data-layer="muscles"]'); pg.wait_for_timeout(300)
        pend = pg.locator('#v-pending')
        check(pend.is_visible() and 'Мышцы' in pg.inner_text('#v-pending-title') and 'в разработке' in pg.inner_text('#v-pending-title'), 'слой «Мышцы»: честное сообщение «в разработке» поверх модели')
        check('Справочные данные' in pg.inner_text('#layer-list') and pg.locator('.struct--btn').count() == 0, 'слой «Мышцы»: только справочные данные, в 3D не выбираются')
        if real:
            shot_p = box.screenshot(); s = lum_stats(shot_p)
            check(s['bright'] < 0.02, 'при неготовом слое модель не показывается (нет ложного скелета вместо мышц)')
        for l in ['external', 'organs', 'circulatory', 'nervous']:
            pg.click(f'[data-layer="{l}"]'); pg.wait_for_timeout(120)
            check(pend.is_visible(), f'слой «{l}»: показан статус «в разработке»')
        pg.click('#v-pending-go'); pg.wait_for_timeout(300)
        check(not pend.is_visible() and pg.evaluate("document.querySelector('#viewer').dataset.layer") == 'skeleton', 'кнопка в оверлее возвращает к готовому слою «Скелет»')
        if real:
            check(lum_stats(box.screenshot())['bright'] > 0.005, 'после возврата на «Скелет» модель снова видна')

        # ---------- 7. автовращение и отрисовка по требованию
        pg.click('#v-rotate'); f_a = int(pg.evaluate("document.querySelector('#viewer-stage').dataset.frames")); pg.wait_for_timeout(700)
        f_b = int(pg.evaluate("document.querySelector('#viewer-stage').dataset.frames"))
        check(pg.evaluate("document.querySelector('#viewer-stage').dataset.autorotate") == '1' and f_b > f_a + 3, f'автовращение работает (кадров за 0,7 с: {f_b - f_a})')
        pg.click('#v-rotate'); pg.wait_for_timeout(2600)
        f_c = int(pg.evaluate("document.querySelector('#viewer-stage').dataset.frames")); pg.wait_for_timeout(900)
        f_d = int(pg.evaluate("document.querySelector('#viewer-stage').dataset.frames"))
        check(f_d == f_c, f'в покое отрисовка останавливается — экономия батареи (кадров за 0,9 с: {f_d - f_c})')

        # ---------- 8. полный экран
        pg.click('#v-full'); pg.wait_for_timeout(500)
        full = pg.evaluate("(()=>{const r=document.querySelector('#viewer').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),window.innerWidth,window.innerHeight,document.documentElement.classList.contains('viewer-open')]})()")
        check(full[0] == full[2] and full[1] == full[3] and full[4], f'полноэкранный режим занимает весь экран {full}')
        sw = pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"); check(sw[0] <= sw[1], f'в полноэкранном режиме нет горизонтальной прокрутки {sw}')
        pg.click('#v-close'); pg.wait_for_timeout(300)
        check(not pg.evaluate("document.documentElement.classList.contains('viewer-open')"), 'выход из полноэкранного режима')

        # ---------- 9. уход со страницы освобождает WebGL
        pg.goto(BASE + '#/catalog'); pg.wait_for_selector('.org-card'); pg.wait_for_timeout(300)
        check(pg.locator('canvas').count() == 0, 'после ухода из лаборатории canvas удалён (контекст WebGL освобождён)')
        pg.go_back(); st2 = ready(pg); check(st2 == 'ready', 'возврат в лабораторию: модель открывается снова')
    check(not errs, f'ошибок в консоли: {errs if errs else 0}')
    ctx.close()

    # ---------- 10. ширина экрана: нет горизонтальной прокрутки на Android-размерах
    for (w, hgt) in [(320, 568), (360, 740), (412, 915)]:
        ctx = new_ctx(b, w, hgt); pg = ctx.new_page(); pg.goto(BASE + '#/lab/wolf'); ready(pg); pg.click('[data-layer="muscles"]')
        sw = pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        out = pg.evaluate('''()=>{const W=document.documentElement.clientWidth,res=[];document.querySelectorAll('#view *').forEach(e=>{if(e.closest('.chips'))return;const r=e.getBoundingClientRect();if(r.width>0&&(r.right>W+1||r.left<-1)){for(let a=e.parentElement;a&&a.id!=='app';a=a.parentElement){if(getComputedStyle(a).overflowX!=='visible'){const ar=a.getBoundingClientRect();if(ar.right<=W+1&&ar.left>=-1)return}}res.push(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className)}});return res.slice(0,3)}''')
        check(sw[0] <= sw[1] and not out, f'{w}x{hgt}: Anatomy Lab без горизонтальной прокрутки {sw} {out or ""}')
        pg.screenshot(path=f'{OUT}/lab-{w}.png', full_page=False)
        ctx.close()

    # ---------- 11. сбои сети и файла
    def scenario(name, setup, expect_codes, retry_ok=True):
        ctx = new_ctx(b); pg = ctx.new_page(); setup(pg, ctx)
        pg.goto(BASE + '#/lab/wolf'); st = ready(pg)
        code = pg.evaluate("document.querySelector('#viewer').dataset.error||''")
        vis = pg.locator('#v-error').is_visible() and pg.locator('#v-retry').is_visible() and len(pg.inner_text('#v-error-title')) > 3
        check(st == 'error' and code in expect_codes and vis, f'{name}: понятная заглушка (код «{code}», заголовок «{pg.inner_text("#v-error-title") if st=="error" else ""}»)')
        check('в списке ниже' in pg.inner_text('#v-error') and pg.locator('.struct').count() > 0, f'{name}: структуры остаются доступны списком')
        return ctx, pg
    ctx, pg = scenario('нет сети', lambda pg, c: pg.route('**/*.glb*', lambda r: r.abort()), ['network', 'offline'])
    pg.unroute('**/*.glb*'); pg.click('#v-retry'); check(ready(pg) == 'ready', 'нет сети: «Повторить» после восстановления сети загружает модель'); ctx.close()
    ctx, pg = scenario('файл не найден (404)', lambda pg, c: pg.route('**/*.glb*', lambda r: r.fulfill(status=404, body='nope')), ['http']); ctx.close()
    ctx, pg = scenario('повреждённый файл', lambda pg, c: pg.route('**/*.glb*', lambda r: r.fulfill(status=200, body='<html>not a model</html>', content_type='text/html')), ['format']); ctx.close()
    ctx, pg = scenario('обрыв и таймаут', lambda pg, c: pg.route('**/*.glb*', lambda r: r.fulfill(status=200, body=b'glTF' + b'\0' * 8, content_type='model/gltf-binary')), ['parse', 'format', 'network']); ctx.close()

    # кэш: после первой загрузки модель открывается без интернета
    ctx = new_ctx(b); pg = ctx.new_page(); pg.goto(BASE + '#/lab/wolf'); first = ready(pg)
    if first == 'ready':
        pg.wait_for_timeout(500); pg.goto(BASE + '#/catalog'); pg.wait_for_selector('.org-card'); ctx.set_offline(True)
        pg.goto(BASE + '#/lab/wolf'); st = ready(pg)
        fc = pg.evaluate("document.querySelector('#viewer').dataset.fromCache")
        check(st == 'ready' and fc == '1', f'офлайн после первой загрузки: модель открывается из кэша устройства (fromCache={fc})')
    ctx.close()

    # экономный режим: модель не грузится сама
    ctx = new_ctx(b); ctx.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true,effectiveType:'4g'}})"); pg = ctx.new_page(); reqs = []
    pg.on('request', lambda r: reqs.append(r.url)); pg.goto(BASE + '#/lab/wolf'); pg.wait_for_selector('#v-ask:not([hidden])', timeout=15000); pg.wait_for_timeout(600)
    check('0,48' in pg.inner_text('#v-ask') or '0,49' in pg.inner_text('#v-ask'), 'экономный режим: показан размер модели («' + pg.inner_text('#v-ask').split('\n')[0] + '»)')
    check(not any('.glb' in u for u in reqs), 'экономный режим: модель не загружается без согласия')
    pg.click('#v-load'); check(ready(pg) == 'ready', 'экономный режим: после нажатия «Загрузить» модель открывается'); ctx.close()
    b.close()

fails = [m for ok, m in results if not ok]
summary = os.environ.get('GITHUB_STEP_SUMMARY')
if summary:
    with open(summary, 'a', encoding='utf-8') as f:
        f.write(f"## Проверка Anatomy Lab в браузере\n\nПройдено: **{len(results) - len(fails)}** из {len(results)}\n\n")
        for ok, m in results: f.write(('- ✅ ' if ok else '- ❌ ') + m + '\n')
print(f'\nпройдено {len(results) - len(fails)} из {len(results)}')
sys.exit(1 if fails else 0)

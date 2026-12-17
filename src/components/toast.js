let timer = null;

/** Уведомление над нижней навигацией; action — необязательная кнопка (например, «Отменить»). */
export function toast(message, { action = '', onAction = null, duration } = {}) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = '';
  const text = document.createElement('span');
  text.textContent = message;
  el.appendChild(text);
  el.classList.toggle('has-action', Boolean(action));
  if (action && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast__action';
    btn.textContent = action;
    btn.addEventListener('click', () => {
      el.classList.remove('is-on');
      onAction();
    });
    el.appendChild(btn);
  }
  el.classList.add('is-on');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('is-on'), duration || (action ? 5000 : 2200));
}

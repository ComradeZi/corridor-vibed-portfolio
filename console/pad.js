/* The controller on touch screens: a direction pad and two buttons under (or beside) the TV. */

const SVG = '<svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="65" fill="#08080a"/><g class="pad__cross"><circle cx="66" cy="66" r="58" fill="#26272c"/><path d="M48 12h36a5 5 0 0 1 5 5v26h26a5 5 0 0 1 5 5v36a5 5 0 0 1-5 5H89v26a5 5 0 0 1-5 5H48a5 5 0 0 1-5-5V89H17a5 5 0 0 1-5-5V48a5 5 0 0 1 5-5h26V17a5 5 0 0 1 5-5z" fill="#121216"/><path d="M66 20l8 12H58zM66 112l8-12H58zM20 66l12-8v16zM112 66l-12-8v16z" fill="#8e9299"/></g></svg>';

export class TouchPad {
  constructor(box, input) {
    this.input = input;
    this.box = box;
    const left = box.appendChild(document.createElement('div')), right = box.appendChild(document.createElement('div'));
    left.className = 'pad__side'; right.className = 'pad__side';
    this.cross = left.appendChild(document.createElement('div'));
    this.cross.className = 'pad__dirs';
    this.cross.innerHTML = SVG;
    this.dir = '';
    this._dirs();
    this.buttons = ['a', 'b'].map((k) => {
      const b = right.appendChild(document.createElement('button'));
      b.type = 'button'; b.className = 'pad__btn pad__btn--' + k; b.textContent = k.toUpperCase();
      const set = (on) => { b.classList.toggle('is-down', on); input(k, on); };
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); set(true); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { if (b.classList.contains('is-down')) set(false); });
      return b;
    });
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    box.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no zooming or scrolling while playing
  }

  _dirs() {
    const c = this.cross;
    let id = null;
    const at = (e) => { // a thumb can roll from one direction to the next
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      if (Math.hypot(x, y) < 0.1) return;
      const flat = Math.abs(x) * (this.dir === 'left' || this.dir === 'right' ? 1.2 : 1), tall = Math.abs(y) * (this.dir === 'up' || this.dir === 'down' ? 1.2 : 1);
      this._go(flat > tall ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down');
    };
    c.addEventListener('pointerdown', (e) => { if (id != null) return; id = e.pointerId; c.setPointerCapture(id); at(e); });
    c.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; this._go(''); } });
  }

  _go(d) {
    if (d === this.dir) return;
    if (this.dir) this.input(this.dir, false);
    this.dir = d;
    this.cross.dataset.dir = d;
    if (d) this.input(d, true);
  }
}

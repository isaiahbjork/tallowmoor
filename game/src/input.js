// input.js — keyboard and mouse: held keys, keys pressed this frame, the pointer, buttons and wheel.

export function makeInput(canvas) {
  const held = new Set(), hit = new Set();
  const inp = {
    mx: 0, my: 0, mouseDown: false, rightDown: false, clicked: false, rclicked: false, wheel: 0,
    down: (code) => held.has(code),
    pressed: (code) => hit.has(code),
    endFrame() { hit.clear(); inp.clicked = false; inp.rclicked = false; inp.wheel = 0; },
  };
  addEventListener('keydown', (e) => {
    if (!held.has(e.code)) hit.add(e.code);
    held.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); inp.mouseDown = false; });
  canvas.addEventListener('mousemove', (e) => { inp.mx = e.clientX; inp.my = e.clientY; });
  canvas.addEventListener('mousedown', (e) => {
    canvas.focus();
    if (e.button === 0) { inp.mouseDown = true; inp.clicked = true; }
    if (e.button === 2) { inp.rightDown = true; inp.rclicked = true; }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) inp.mouseDown = false; if (e.button === 2) inp.rightDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { inp.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  return inp;
}

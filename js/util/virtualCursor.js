export let virtualCursorOn = canvas => {
   canvas.vc = {x:0, y:0, z:0};
   canvas.addEventListener('mousedown', () => canvas.vc.z = true);
   canvas.addEventListener('mouseup', () => canvas.vc.z = false);
   canvas.addEventListener('click', e => {
      if (e.offsetX < 55 && e.offsetY < 55)
         if (document.pointerLockElement !== canvas)
            canvas.requestPointerLock({ unadjustedMovement: true })
               .catch(() => { canvas.requestPointerLock(); });
   });
   document.addEventListener('pointerlockchange', () =>
      document[(document.pointerLockElement === canvas ? 'add' : 'remove') + 'EventListener']
               ('mousemove', e => { canvas.vc.x += e.movementX; canvas.vc.y += e.movementY; }));
   document.addEventListener('pointerlockerror', () => console.error('Pointer lock failed.'));
}
export let virtualCursorOff = canvas => document.exitPointerLock();
export let virtualCursorIsOn = canvas => document.pointerLockElement === canvas;

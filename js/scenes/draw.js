import * as cg from "../render/core/cg.js";
export const init = async model => {
   const sw = window.screen.width, sh = window.screen.height;
   window.interactMode = 4;
   let isMouseDown = false, P = [], strokes = model.add();
   model.animate(() => {
      while (strokes.nChildren() > 0)
         strokes.remove(0);
      for (let n = 0 ; n < P.length ; n++)
          strokes.add(clay.strokeForm(P[n], .01, 'stroke' + n));
   });
   let pos = e => [ 1.435 * (e.clientX-100 - sw/2) / (sw/2),
                   -1.435 * (e.clientY- 40 - sh/2) / (sw/2) + 1.6, 0 ];
   window.mousedown = e => {
      isMouseDown = true;
      P.push([pos(e)]);
   }
   window.mousemove = e => {
      if (isMouseDown)
         P[P.length-1].push(pos(e));
   }
   window.mouseup = e => {
      isMouseDown = false;
   }
}


import * as cg from '../render/core/cg.js';
import { videoBackground2 } from '../render/core/videoBackground2.js';
import { matchCurves } from '../render/core/matchCurves3D.js';
import { virtualCursorOn, virtualCursorIsOn } from '../util/virtualCursor.js';

virtualCursorOn(canvas);

window.cs1 = { strokes: [], keys: {}, m: cg.mIdentity() };

export const init = async model => {
   window.interactMode = 4;
   let isComputer = navigator.userAgent.toLowerCase().includes('33.0.0');

   // addTextObj IS USEFUL FOR ADDING DEBUGGING MESSAGES INTO THE 3D SCENE.

   let addTextObj = text => {
      let lines = text.split('\n'), maxChars = 0;
      for (let n in lines)
         maxChars = Math.max(maxChars, lines[n].length);

      let form = 'TEXT' + text;
      clay.textForm(form, lines.length, maxChars);
      clay.textSet(form, text);

      let obj = scene.add(form);
      clay.textShader(obj, '.5');
      return obj;
   }

   let bgObj;          // bgObj APPEARS BEHIND THE PERSON IN THE VIDEO
   if (isComputer) {   // BUT IN FRONT OF A WHITE WALL OR WHITEBOARD.
      bgObj = await videoBackground2(model);
      header.hidden = true;
      window.isBackFace = true;
   }

   let isDirty = false;
   let ST = null, mode = null, timer;
   let square = [ [ [-1,1,0],[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0] ] ];
   let cube = [];
   for (let u = -1 ; u <= 1 ; u += 2)
   for (let v = -1 ; v <= 1 ; v += 2) {
      cube.push([ [u,v,-1], [u,v,1] ]);
      cube.push([ [v,-1,u], [v,1,u] ]);
      cube.push([ [-1,u,v], [1,u,v] ]);
   }
   let drawnCube;

   matchCurves.addGlyphFromCurves('cube', square, (time, T) =>
      matchCurves.animate( () => {
         if (! drawnCube)
	    drawnCube = scene.add('cube').opacity(.5);
	 drawnCube.identity().move(T[0],T[1],T[2])
	                     .scale(T[3],T[3],Math.min(1,time)*T[3]);
      } )
   );

   let scene = model.add().move (isComputer ? [0,-1,0] : [0,0,0])
                          .scale(isComputer ? [2,2,-1] : 1);

   let strokes = scene.add().color(0,0,0).dull();

   // PLACE SOME EXAMPLE OBJECTS TO FLOAT IN THE SCENE (REMOVE LATER).

   let box = scene.add().move(-.25,1.5,0).turnY(.5).scale(.1,.1,.05);
   box.add('cube').move(0,0, .5).scale(1,1,.5).color(0,.5,1);
   box.add('cube').move(0,0,-.5).scale(1,1,.5).color(1,0,0);

   let textForm = 'text object';
   clay.textForm(textForm, 10, 5);
   let text = scene.add().move( .25,1.5,0).turnY(-.5);
   clay.textShader(text, '.5');
   text.add(textForm).scale(.02).move(-5,5,0);
   clay.textSet(textForm, "This is\nan example\nof a block\nof text\nto read.");

   // PRESS: START STROKE, DRAG: DRAW STROKE, CLICK: DELETE ALL STROKES

   inputEvents.onMove = hand => {
      if (keys[' '])
         if (! keysPrev[' '])
	    inputEvents.onPress(hand);
         else
	    inputEvents.onDrag(hand);
   }

   inputEvents.onPress = hand => {
      if (hand == 'right') {
         mode = 'draw';
         cs1.strokes.push([inputEvents.pos(hand)]);
	 isDirty = true;
      }
   }
   inputEvents.onDrag = hand => {
      if (hand == 'right') {
         cs1.strokes[cs1.strokes.length-1].push(inputEvents.pos(hand));
	 isDirty = true;
      }
   }
   inputEvents.onClick = hand => {
      if (hand == 'right') {
	 mode = null;
         cs1.strokes.length = 0;
	 isDirty = true;
      }
      if (hand == 'left') {
         ST = matchCurves.recognize(cs1.strokes);
	 mode = 'morph';
	 timer = 0;
      }
   }

   let computerKeyDown   = key => { cs1.keys[key] = true; isDirty = true; }
   let computerKeyUp = key => { delete cs1.keys[key]; isDirty = true; }

   let wearableKeyDown = key => {
      switch (key) {
      }
   }

   let wearableKeyUp = key => {
      let xf = m => transformWorldCoords(m);
      switch (key) {
/*
      case 'ArrowLeft' : xf(cg.mTranslate(-.05,0,0)); break;
      case 'ArrowRight': xf(cg.mTranslate( .05,0,0)); break;
      case 'ArrowDown' : xf(cg.mTranslate(0,-.05,0)); break;
      case 'ArrowUp'   : xf(cg.mTranslate(0, .05,0)); break;
      case '['         : xf(cg.mTranslate(0,0,-.05)); break;
      case ']'         : xf(cg.mTranslate(0,0, .05)); break;
      case '-'         : xf(cg.mRotateY( .05)); break;
      case '='         : xf(cg.mRotateY(-.05)); break;
*/
      }
   }

   window.keydown = e => {
      computerKeyDown(e.key);
   }
   window.keyup = e => {
      computerKeyUp(e.key);
      let xf = m => {
         cs1.m = cg.mMultiply(cs1.m, m);
         isDirty = true;
      }
      switch (e.key) {
      case 'ArrowLeft' : xf(cg.mTranslate(-.05,0,0)); break;
      case 'ArrowRight': xf(cg.mTranslate( .05,0,0)); break;
      case 'ArrowDown' : xf(cg.mTranslate(0,-.05,0)); break;
      case 'ArrowUp'   : xf(cg.mTranslate(0, .05,0)); break;
      case '['         : xf(cg.mTranslate(0,0,-.05)); break;
      case ']'         : xf(cg.mTranslate(0,0, .05)); break;
      case '-'         : xf(cg.mRotateY( .05)); break;
      case '='         : xf(cg.mRotateY(-.05)); break;
      }
   }

   let gestureType = -1, vcz = 0, vcs = [];

   model.animate(() => {

      // USE THE COMPUTER TRACKPAD TO SET ONE OF 8 GESTURE TYPES
      // BY STROKING IN ONE DIRECTION: E, NE, N, NW, W, SW, S, SE
      // TO SET THE MEANING OF WHAT THE POINTING FINGER DOES IN XR.

      if (virtualCursorIsOn(canvas)) {
         if (canvas.vc.z && ! vcz)
	    canvas.vc.x = canvas.vc.y = 0;
         if (canvas.vc.z)
	    vcs.push([canvas.vc.x,canvas.vc.y]);
         if (! canvas.vc.z && vcz) {
	    let dx = vcs[vcs.length-1][0] - vcs[0][0];
	    let dy = vcs[vcs.length-1][1] - vcs[0][1];
	    gestureType = (4 * (13/8 + Math.atan2(dx,dy)/Math.PI) >> 0) % 8;
	    console.log('Setting gesture type to', gestureType);
         }
         vcz = canvas.vc.z;
      }

      if (ST && mode == 'morph') {
         timer += 1.8 * model.deltaTime;
         if (timer < 1)                           // MORPH AFTER RECOGNIZING
            cs1.strokes = matchCurves.mix(ST[0], ST[1], cg.ease(timer));
         else {                                   // ANIMATE AFTER MORPHING
            let glyph = matchCurves.glyph(ST[2]);
            if (glyph.code)
               cs1.strokes = glyph.code(timer - 1, ST[3]);
         }
	 isDirty = true;
      }

      if (isDirty) {
         server.broadcastGlobal('cs1');
	 console.log(cs1.keys);
	 isDirty = false;
      }

      cs1 = server.synchronize('cs1');

      if (! isComputer) {
         setWorldCoords(cs1.m);

	 for (let key in cs1.keys)
	    if (! keys[key]) {
	       wearableKeyDown(key);
	       keys[key] = true;
            }

         keysPrev = {};
	 for (let key in keys) {
	    keysPrev[key] = true;
	    if (! cs1.keys[key]) {
	       wearableKeyUp(key);
	       keys[key] = false;
	    }
	 }
      }

      while (strokes.nChildren() > 0)
         strokes.remove(0);
      for (let n = 0 ; n < cs1.strokes.length ; n++)
          strokes.add(clay.strokeForm(cs1.strokes[n], .006, 'stroke'+n));
   });

   let keys = {}, keysPrev = {};

   let transformWorldCoords = m => { 
      worldCoords = cg.mMultiply(worldCoords, m);
      clay.root().setMatrix(worldCoords); 
      clay.inverseRootMatrix = cg.mInverse(worldCoords);
   }

   let setWorldCoords = m => { 
      window.worldCoords = m;
      clay.root().setMatrix(worldCoords); 
      clay.inverseRootMatrix = cg.mInverse(worldCoords);
   }           
}


import * as cg from '../render/core/cg.js';
import { videoBackground2 } from '../render/core/videoBackground2.js';
import { MatchCurves } from '../render/core/matchCurves3D.js';
import { virtualCursorOn, virtualCursorIsOn } from '../util/virtualCursor.js';

let sequence = 'slidesKen';

virtualCursorOn(canvas);

const MOVE=1, SCALE=3, YAW=5, DELETE=6, COLOR=7;

window.cs2 = {
   strokes: [],
   objects: [],
   keyDown: {},
   gesture: MOVE
};

export const init = async model => {

   let slidesList, slides = [''];
   async function loadTextFile(fileName) {
     try {
       const response = await fetch('./media/text/' + fileName + '.txt');
       if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
       slidesList = await response.text();
     } catch (error) {
       console.error('Failed to load file:', error);
     }
   }
   loadTextFile(sequence);

   let matchCurves = new MatchCurves();

   window.interactMode = 4;
   let isComputer = navigator.userAgent.toLowerCase().includes('33.0.0');

   let background;     // background OBJECTS APPEAR BEHIND THE PRESENTER
   if (isComputer) {   // VIDEO WHEN IN FRONT OF A WHITE WALL OR WHITEBOARD.
      background = await videoBackground2(model);
      header.hidden = true;
      window.isBackFace = true;
   }

   let objectColor = [.5,.5,.5];
   const colors = [[1,1,1],[1,0,0],[1,.3,0],[1,1,0],[0,1,0],[0,1,1],[0,0,1],[1,0,1],[0,0,0]];

   let isDirty = false, ST = null, mode = null, timer, penDown, isBgText;

   let square = [ [-1,-1,0],[-1,1,0],[1,1,0],[1,-1,0],[-1,-1,0] ];

   let circle = [];
   for (let n = 0 ; n <= 30 ; n++) {
      let theta = 2 * Math.PI * n / 30;
      circle.push([Math.sin(theta), Math.cos(theta), 0]);
   }

   let sketch = { cube: square, sphere: circle };

   for (let form in sketch)
      matchCurves.addGlyphFromCurves(form, [ sketch[form] ], (time, T) =>
         matchCurves.animate( () => {
            if (time == 0)
	       cs2.objects.push({form: form, yaw: 0});
            if (time <= 1) {
               let obj = cs2.objects[cs2.objects.length-1];
               obj.move = [T[0],T[1],T[2]];
               obj.scale = cg.scale([T[3],T[3],T[3]*time], 1 + .012 / T[3]);
               obj.color = objectColor;
	       isDirty = true;
            }
         } )
      );

   let scene = model.add().move (isComputer ? [0,-1,0] : [0,0,0])
                          .scale(isComputer ? [2,2,-1] : 1);

   let messages = scene.add().move(0,1.5,0).scale(.02);
   let strokes = scene.add().dull();
   let objects = scene.add();
   let index = {left: -1, right: -1};
   let pos = {left: [0,0,0], right: [0,0,0]};

   // PLACE SOME EXAMPLE OBJECTS TO FLOAT IN THE SCENE (REMOVE LATER).

   let bgText, slide, slideIndex = 0;

   let loadSlide = index => {
      if (slide)
         background.remove(slide);
      if (slides[index].length > 0) {
         slide = background.addImage('../../media/textures/' + slides[index]).scale(0);
         slide.isPlaced = false;
      }
      else
         slide = null;
      slideIndex = index;
   }
   let loadNextSlide = () => loadSlide((slideIndex + 1) % slides.length);
   let loadPrevSlide = () => loadSlide((slideIndex + slides.length - 1) % slides.length);

   if (isComputer) {
      let bgMessage = `
 This is an example 
 of a thing that is
 being shown behind 
 the presenter when 
 they are against a 
 white wall.
`;
      bgText = background.addText(bgMessage).scale(0);
      loadSlide(0);
   }


   let box = scene.add().move(-.25,1.5,0).turnY(.5).scale(.1,.1,.05);
   box.add('cube').move(0,0, .5).scale(1,1,.5).color(0,.5,1);
   box.add('cube').move(0,0,-.5).scale(1,1,.5).color(1,0,0);

   let textForm = 'text object';
   clay.textForm(textForm, 10, 5);
   let textObj = scene.add().move( .25,1.5,0).turnY(-.5);
   textObj.add(textForm).textShader().scale(.02).move(-5,5,0);
   clay.textSet(textForm, "This is\nan example\nof a block\nof text\nto read.");

   inputEvents.onMove = hand => {
      if (isComputer) return;

      if (mode == 'modify' && index[hand] >= 0) {
	 switch (cs2.gesture) {
	    default: // MOVE
	    {
	       let motion = cg.subtract(inputEvents.pos(hand), pos[hand]);
	       let obj = cs2.objects[index[hand]];
	       obj.move = cg.add(obj.move, motion);
            }
	    break;
	    case YAW:
	    {
	       let dx = inputEvents.pos(hand)[0] - pos[hand][0];
	       let obj = cs2.objects[index[hand]];
	       obj.yaw += 4 * dx;
            }
	    break;
	    case SCALE:
	    {
	       let dy = inputEvents.pos(hand)[1] - pos[hand][1];
	       let obj = cs2.objects[index[hand]];
	       obj.scale = cg.scale(obj.scale, 1 + 2 * dy);
	    }
	    break;
	    case DELETE:
	    {
	       cs2.objects.splice(index[hand], 1);
	       index[hand] = -1;
	       mode = null;
	    }
	    break;
	    case COLOR:
	    {
	       let obj = cs2.objects[index[hand]];
	       let d = cg.subtract(inputEvents.pos(hand), pos[hand]);
	       let clip = i => Math.max(0, Math.min(1, objectColor[i]));
	       objectColor = cg.add([clip(0),clip(1),clip(2)], cg.scale(d,4));
	       obj.color = objectColor.slice();
	    }
	    break;
	 }
	 isDirty = true;
	 pos[hand] = inputEvents.pos(hand).slice();
      }

      if (hand == 'right') {
         let spaceDown = cs2.keyDown[' '];
         if (  spaceDown && ! penDown) inputEvents.onPress(hand);
         if (  spaceDown &&   penDown) inputEvents.onDrag(hand);
         if (! spaceDown &&   penDown) inputEvents.onRelease(hand);
         penDown = spaceDown;
      }
   }

   inputEvents.onPress = hand => {
      if (isComputer || mode == 'modify') return;

      mode = 'draw';
      cs2.strokes.length = 0;
      cs2.strokes.push([inputEvents.pos(hand)]);
      isDirty = true;
   }
   inputEvents.onDrag = hand => {
      if (isComputer || mode == 'modify') return;

      cs2.strokes[cs2.strokes.length-1].push(inputEvents.pos(hand));
      isDirty = true;
   }
   inputEvents.onRelease = hand => {
      if (isComputer) return;

      if (mode == 'modify') {
         mode = null;
	 return;
      }

      if (cs2.strokes[0].length < 10) {
         onClick(hand);
	 return;
      }

      ST = matchCurves.recognize(cs2.strokes);
      mode = 'morph';
      timer = 0;
   }
   let onClick = hand => {
      if (isComputer) return;

      if (mode == 'modify') {
         mode = null;
	 return;
      }

      index[hand] = -1;
      let ipos = inputEvents.pos(hand);
      for (let n = 0 ; n < objects.nChildren() ; n++) {
         let object = objects.child(n);
	 let m = cg.mInverse(object.getMatrix());
	 let p = cg.mTransform(m, ipos);
	 if (p[0]*p[0] < 1 && p[1]*p[1] < 1 && p[2]*p[2] < 1) {
	    mode = 'modify';
	    index[hand] = n;
	    pos[hand] = ipos.slice();
            cs2.strokes.length = 0;
	    return;
         }
      }
      mode = null;
   }

   let wearableKeyPress = key => { }

   let wearableKeyRelease = key => {
      if (keyDown.Alt) {
         let xf = m => transformWorldCoords(m);
         switch (key) {
         case 'ArrowLeft' : xf(cg.mTranslate(-.05,0,0)); break;
         case 'ArrowRight': xf(cg.mTranslate( .05,0,0)); break;
         case 'ArrowDown' : xf(cg.mTranslate(0,-.05,0)); break;
         case 'ArrowUp'   : xf(cg.mTranslate(0, .05,0)); break;
         case '“'         : xf(cg.mTranslate(0,0,-.05)); break;
         case '‘'         : xf(cg.mTranslate(0,0, .05)); break;
         case '–'         : xf(cg.mRotateY( .05)); break;
         case '≠'         : xf(cg.mRotateY(-.05)); break;
         }
      }
      else {
         switch (key) {
         case 'c': cs2.gesture = COLOR ; break;
         case 'd': cs2.gesture = DELETE; break;
         case 'm': cs2.gesture = MOVE  ; break;
         case 's': cs2.gesture = SCALE ; break;
         case 'y': cs2.gesture = YAW   ; break;
	 default : return;
	 }
         onClick('right');
      }
   }

   window.keydown = e => { cs2.keyDown[e.key] = true; isDirty = true; }
   window.keyup   = e => {
      if (! cs2.keyDown.ALT) {
         switch (e.key) {
         case 't': isBgText = ! isBgText; break;
         case 'ArrowRight': loadNextSlide(); break;
         case 'ArrowLeft' : loadPrevSlide(); break;
         }
      }
      delete cs2.keyDown[e.key];
      isDirty = true;
   }

   let vcz = 0, vcs = [];

   let parseGesture = (dx,dy) => {
      if (dx*dx + dy*dy < 10*10)
         return 0;
      return 1 + (4 * (13/8 + Math.atan2(dx,dy)/Math.PI) >> 0) % 8;
   }

   model.animate(() => {
      if (isComputer) {

         if (slidesList && slides.length == 1) {
	    let slideNames = slidesList.split('\n');
	    for (let i = 0 ; i < slideNames.length ; i++)
	       if (slideNames[i])
	          slides.push(slideNames[i]);
	 }

         if (slide && ! slide.isPlaced && slide.txtrSize) {
            slide.identity()
	         .move(0, 2, -2)
	         .scale(2 * slide.txtrSize[0] / slide.txtrSize[1], 2, 1);
            slide.isPlaced = true;
         }

         if (isBgText)
            bgText.identity().move(-1.1+   Math.sin(model.time),
	                            2.2+.5*Math.cos(model.time),-2).scale(.1);
         else
            bgText.scale(0);
      }

      // USE THE COMPUTER TRACKPAD TO SET ONE OF 9 GESTURE TYPES BY
      // A CLICK (gt=0) OR A STROKE IN E,NE,N,NW,W,SW,S,SE (gt=1-8)
      // TO SET THE MEANING OF WHAT THE POINTING FINGER DOES IN XR.

      if (virtualCursorIsOn(canvas)) {
         if (canvas.vc.z && ! vcz)
	    canvas.vc.x = canvas.vc.y = 0;
         if (canvas.vc.z)
	    vcs.push([canvas.vc.x,canvas.vc.y]);
         if (! canvas.vc.z && vcz) {
	    let dx = vcs[vcs.length-1][0] - vcs[0][0];
	    let dy = vcs[vcs.length-1][1] - vcs[0][1];
	    cs2.gesture = parseGesture(dx, dy);
	    isDirty = true;
         }
         vcz = canvas.vc.z;
      }

      if (ST && mode == 'morph') {
         let prevTimer = timer;
         timer += 1.8 * model.deltaTime;
         if (timer < 1)                           // MORPH AFTER RECOGNIZING
            cs2.strokes = matchCurves.mix(ST[0], ST[1], cg.ease(timer));
         else {                                   // ANIMATE AFTER MORPHING
            let glyph = matchCurves.glyph(ST[2]);
            if (glyph.code) {
	       if (prevTimer < 1)
	          timer = 1;
               glyph.code(timer - 1, ST[3]);
            }
	    if (timer >= 2)
	       mode = null;
         }
	 isDirty = true;
      }

      if (isDirty) {
         server.broadcastGlobal('cs2');
	 isDirty = false;
      }

      cs2 = server.synchronize('cs2');
      
      if (! isComputer) {
         while (messages.nChildren() > 0)
            messages.remove(0);
         messages.addText(cs2.gesture==3 ? 'scale' :
	                  cs2.gesture==5 ? 'delete' :
	                  cs2.gesture==7 ? 'color' : 'move').color(.5,.75,1);
      }

      while (strokes.nChildren() > 0)
         strokes.remove(0);
      for (let n = 0 ; n < cs2.strokes.length ; n++)
         strokes.add(clay.strokeForm(cs2.strokes[n], .006, 'stroke'+n)).color(objectColor);

      while(objects.nChildren() > 0)
         objects.remove(0);
      for (let n = 0 ; n < cs2.objects.length ; n++) {
         let obj = cs2.objects[n];
         objects.add(obj.form).move(obj.move)
	                      .turnY(obj.yaw)
	                      .scale(obj.scale)
			      .color(obj.color);
      }

      if (! isComputer) {
         for (let key in cs2.keyDown)
            if (! keyDown[key])
               wearableKeyPress(key);
         for (let key in keyDown)
            if (! cs2.keyDown[key])
               wearableKeyRelease(key);
         keyDown = {};
         for (let key in cs2.keyDown)
            keyDown[key] = true;
      }
   });

   let keyDown = {};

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


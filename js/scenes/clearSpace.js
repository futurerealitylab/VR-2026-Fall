import * as cg from '../render/core/cg.js';
import { videoBackground2 } from '../render/core/videoBackground2.js';
import { MatchCurves } from '../render/core/matchCurves3D.js';
import { virtualCursorOn, virtualCursorIsOn } from '../util/virtualCursor.js';

/*
   We should each select a computer graphics topic
   to build 3D interactive ClearSpace content for:

KEN	GPU vertex and fragment shaders
JAMES	Ray tracing, Phong reflectance
FRANK	Shadows, reflection, refraction, fog
	Noise and procedural texturing
	Matrices and linear transformations
	Polygons: cube/sphere/cylinder/torus
	Hierarchical models, joint rotation
	Texture mapping and sampling
	Paths, spline curves and surfaces
	Implicit surfaces, skinning+blending
	Character animation
EROS	Keyframe animation and storytelling
KERU	Lesson iteration with an AI agent
	Mixed reality with SO-101 robot
	Mixed reality with Chessnut Move
*/

let sequence = 'slidesKen';

virtualCursorOn(canvas);

const MOVE=1, ADJUST=2, SCALE=3, YAW=5, DELETE=6, COLOR=7;

let initState = () =>
window.cs2 = {
   strokes: [],
   objects: [],
   keyDown: {},
   isTyping: false,
   input  : { state: 'up' },
};

initState();

export const init = async model => {

   let showStrokes = true;

   // LOAD THE PRESENTER'S SLIDE DECK DESCRIPTION FILE.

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

   // CHECK WHETHER THIS IS THE COMPUTER CLIENT OR THE WEARABLE CLIENT

   window.interactMode = 4;
   let isComputer = navigator.userAgent.toLowerCase().includes('33.0.0');

   // SET UP THE VIDEO OF THE PRESENTER THAT WILL BE SEEN ON THE COMPUTER

   let background;     // background OBJECTS APPEAR BEHIND THE PRESENTER
   if (isComputer) {   // VIDEO WHEN IN FRONT OF A WHITE WALL OR WHITEBOARD.
      background = await videoBackground2(model);
      header.hidden = true;
      window.isBackFace = true;
   }

   let isDirty = false, ST = null, mode = null, timer, penDown, isBgText;
   let fakeXR = false, isPenDown = false;

   let shaderCode = `\
color *= .5
  + noise(2.*vAPos -
  uTime*vec3(0.,$0,.4));`;
   let sliderValue = 0;

   // DEFINE SOME USEFUL SKETCH SHAPES

   let squareNNCW  = [ [-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0] ];
   let squareNNCCW = [ [-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0] ];

   let squareNPCW  = [ [-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0] ];
   let squareNPCCW = [ [-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0] ];

   let squarePPCW  = [ [ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0] ];
   let squarePPCCW = [ [ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0] ];

   let squarePNCW  = [ [ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0] ];
   let squarePNCCW = [ [ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0] ];

   let line0N0P = [ [ 0,-1,0],[ 0, 1,0] ];
   let line0P0N = [ [ 0, 1,0],[ 0,-1,0] ];
   let lineN0P0 = [ [-1, 0,0],[ 1, 0,0] ];
   let lineP0N0 = [ [ 1, 0,0],[-1, 0,0] ];

   let circle0NCW = [], circle0NCCW = [], circle0PCW = [], circle0PCCW = [];
   let circleN0CW = [], circleN0CCW = [], circleP0CW = [], circleP0CCW = [];

   for (let n = 0 ; n <= 30 ; n++) {
      let theta = 2 * Math.PI * n / 30, c = Math.cos(theta), s = Math.sin(theta);

      circle0NCW .push([-s,-c, 0]);
      circle0NCCW.push([ s,-c, 0]);
      circle0PCW .push([ s, c, 0]);
      circle0PCCW.push([-s, c, 0]);

      circleN0CW .push([-c, s, 0]);
      circleN0CCW.push([-c,-s, 0]);
      circleP0CW .push([ c,-s, 0]);
      circleP0CCW.push([ c, s, 0]);
   }

   // CONVERT HAND-DRAWN SKETCHES TO 3D OBJECTS IN THE SCENE

   let matchCurves = new MatchCurves();

   let sketch = {
      textWindow: squareNPCW,
      cube      : squareNNCW,
      slider    : line0N0P,
      sphere    : circle0PCW,
   };

   let objectColor = [.5,.5,.5];

   for (let form in sketch)
      matchCurves.addGlyphFromCurves(form, [ sketch[form] ], (time, T) =>
         matchCurves.animate( () => {
            if (time == 0)
	       cs2.objects.push({form: form, yaw: 0, value: 0});
            let obj = cs2.objects[cs2.objects.length-1];
            if (time < 1) {
               obj.move = [T[0],T[1],T[2]];
               obj.scale = cg.scale([T[3],T[3],T[3]*time], 1 + .012 / T[3]);
               obj.color = objectColor;
	       isDirty = true;
            }
	    else if (! obj.isFinishedMorphing) {
	       obj.isFinishedMorphing = true;
               obj.scale = cg.scale([1,1,1], T[3] * (1 + .012 / T[3]));
	       switch (form) {
	       case 'textWindow':
	          obj.value = { text: shaderCode, index: shaderCode.length };
		  break;
	       }
	       isDirty = true;
	    }
         } )
      );

   // CREATE THE SCENE'S ROOT OBJECT AND TOP LEVEL SUB-OBJECTS

   let scene = model.add().move (isComputer ? [0,-1,0] : [0,0,0])
                          .scale(isComputer ? [2,2,-1] : 1);
   let messages = scene.add().move(0,1.5,0).scale(.02);
   let strokes = scene.add().dull();
   let objects = scene.add();

   // HANDLE ADVANCING THROUGH THE SLIDE DECK ON THE COMPUTER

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

   // PLACE SOME EXAMPLE OBJECTS TO FLOAT IN THE SCENE (WE WILL EVENTUALLY REMOVE THIS).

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

   // ON THE WEARABLE, RESPOND TO A FINGER OR A CONTROLLER MOVING IN 3D

   let index = {left: -1, right: -1};
   let pos = {left: [0,0,0], right: [0,0,0]};

   let move = (p, hand) => {
      if (mode == 'modify' && index[hand] >= 0) {
	 switch (cs2.input.gesture) {
	    case ADJUST:
	    {
	       let obj = cs2.objects[index[hand]];
	       let dy = (p[1] - pos[hand][1]) / obj.scale[1];
	       obj.value = Math.max(-1, Math.min(1, obj.value + dy));
	       sliderValue = obj.value + .001;
	    }
	    break;
	    case COLOR:
	    {
	       let obj = cs2.objects[index[hand]];
	       let d = cg.subtract(p, pos[hand]);
	       let clip = i => Math.max(0, Math.min(1, objectColor[i]));
	       objectColor = cg.add([clip(0),clip(1),clip(2)], cg.scale(d,4));
	       obj.color = objectColor.slice();
	    }
	    break;
	    case DELETE:
	    {
	       cs2.objects.splice(index[hand], 1);
	       index[hand] = -1;
	       mode = null;
	    }
	    break;
	    case MOVE:
	    {
	       let motion = cg.subtract(p, pos[hand]);
	       let obj = cs2.objects[index[hand]];
	       obj.move = cg.add(obj.move, motion);
            }
	    break;
	    case SCALE:
	    {
	       let dy = p[1] - pos[hand][1];
	       let obj = cs2.objects[index[hand]];
	       obj.scale = cg.scale(obj.scale, 1 + 2 * dy);
	    }
	    break;
	    case YAW:
	    {
	       let dx = p[0] - pos[hand][0];
	       let obj = cs2.objects[index[hand]];
	       obj.yaw += 4 * dx;
            }
	    break;
	 }
	 isDirty = true;
      }
      pos[hand] = p.slice();
   }
   let press = p => {
      mode = 'draw';
      cs2.strokes.length = 0;
      cs2.strokes.push([p]);
      isDirty = true;
   }
   let drag = p => {
      cs2.strokes[cs2.strokes.length-1].push(p);
      isDirty = true;
   }
   let release = (p, hand) => {
      if (mode == 'modify') {
         mode = null;
	 return;
      }
      if (cs2.strokes[0].length < 10) {
         onClick(p, hand);
	 return;
      }
      ST = matchCurves.recognize(cs2.strokes);
      mode = 'morph';
      timer = 0;
   }

   inputEvents.onMove = hand => {
      if (isComputer) return;
      move(inputEvents.pos(hand), hand);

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
      press(inputEvents.pos(hand));
   }
   inputEvents.onDrag = hand => {
      if (isComputer || mode == 'modify') return;
      drag(inputEvents.pos(hand));
   }
   inputEvents.onRelease = hand => {
      if (isComputer) return;
      release(hand);
   }
   let onClick = (p, hand) => {
      if (isComputer && !fakeXR) return;

      if (mode == 'modify') {
         mode = null;
	 return;
      }

      index[hand] = -1;
      let ipos = p;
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

   // ON THE WEARABLE, RESPOND TO KEYBOARD EVENTS RELAYED FROM THE COMPUTER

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
         case 'a': cs2.input.gesture = ADJUST; break;
         case 'c': cs2.input.gesture = COLOR ; break;
         case 'd': cs2.input.gesture = DELETE; break;
         case 'm': cs2.input.gesture = MOVE  ; break;
         case 's': cs2.input.gesture = SCALE ; break;
         case 'y': cs2.input.gesture = YAW   ; break;
	 }
         onClick(pos.right, 'right');
      }
   }

   // THE COMPUTER CLIENT SENDS MOUSE EVENTS TO THE WEARABLE.
   //
   // MOUSE DRAG ON THE TRACKPAD SETS ONE OF 9 GESTURE TYPES BY
   // A CLICK (gt=0) OR A STROKE IN E,NE,N,NW,W,SW,S,SE (gt=1-8).

   let parseGesture = (dx,dy) => {
      if (dx*dx + dy*dy < 10*10)
         return 0;
      return 1 + (4 * (13/8 + Math.atan2(dx,dy)/Math.PI) >> 0) % 8;
   }
   let mx, my;

   const sw = window.screen.width, sh = window.screen.height;
   let toScreen = e => [ 1.435 * (e.clientX-100 - sw/2) / (sw),
                        -1.435 * (e.clientY- 40 - sh/2) / (sw) + 1.3, 0 ];

   window.mousedown = e => {
      if (fakeXR) {
         press(toScreen(e));
	 isPenDown = true;
         return;
      }

      cs2.input = {
         state : 'press',
         button: e.button,
      };
      mx = virtualCursorIsOn(canvas) ? canvas.vc.x : e.clientX;
      my = virtualCursorIsOn(canvas) ? canvas.vc.y : e.clientY;
      isDirty = true;
   }
   window.mousemove = e => {
      if (fakeXR) {
         if (isPenDown)
            drag(toScreen(e));
         else
            move(toScreen(e), 'right');
         return;
      }
   }
   window.mouseup = e => {
      if (fakeXR) {
	 release(toScreen(e), 'right');
	 isPenDown = false;
         return;
      }

      let dx = (virtualCursorIsOn(canvas) ? canvas.vc.x : e.clientX) - mx;
      let dy = (virtualCursorIsOn(canvas) ? canvas.vc.y : e.clientY) - my;
      cs2.input = {
         state  : 'release',
         button : e.button,
	 gesture: parseGesture(dx, dy),
      };
      isDirty = true;
   }
   document.addEventListener('contextmenu', e => e.preventDefault());

   // RESPOND TO KEY EVENTS ON THE COMPUTER KEYBOARD

   window.keydown = e => {
      cs2.keyDown[e.key] = true;
      if (fakeXR)
         wearableKeyPress(e.key);
      isDirty = true;
   }
   window.keyup = e => {
      console.log('key:', e.key);
      if (cs2.keyDown.Alt) {
         switch (e.key) {
         case 'ƒ': fakeXR = ! fakeXR;
                   break; // Alt-f
         case '†': cs2.isTyping = 1 - cs2.isTyping;
	           break; // Alt-t
         case 'Backspace': initState();
	           break; // Alt-Backspace
	 }
      }
      else if (! cs2.isTyping) {
         switch (e.key) {
         case 't': isBgText = ! isBgText; break;
         case 'ArrowRight': loadNextSlide(); break;
         case 'ArrowLeft' : loadPrevSlide(); break;
         }
      }
      else if (index.right >= 0) {
         let obj = cs2.objects[index.right];
	 if (obj.form == 'textWindow') {
	    let text = obj.value.text;
	    let i = obj.value.index;
	    let key = e.key;
	    switch (key) {
	    case 'Enter': key = '\n'; break;
	    }
	    switch (key) {
            case 'Shift':
            case 'ArrowUp':
            case 'ArrowDown':
	       break;
            case 'ArrowRight':
	       i = Math.min(i+1, text.length);
	       break;
            case 'ArrowLeft':
	       i = Math.max(0, i-1);
	       break;
	    case 'Backspace':
	       text = text.slice(0,i-1) + text.slice(i);
	       i--;
	       break;
            default:
	       text = text.slice(0,i) + key + text.slice(i);
	       i++;
	       break;
	    }
	    obj.value.text = text;
	    obj.value.index = i;
	 }
      }

      delete cs2.keyDown[e.key];
      if (fakeXR)
         wearableKeyRelease(e.key);
      isDirty = true;
   }

   // PARSE A SIMPLE GESTURE: CLICK => 0, AND STROKE IN A COMPASS DIRECTION => 1...8

   model.animate(() => {

      if (isComputer) {

         // ON THE COMPUTER SHOW THE CURRENT LECTURE SLIDE IN THE BACKGROUND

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

	 // ON THE COMPUTER SHOW AN EXAMPLE OF BACKGROUND TEXT
	 // THIS IS JUST TO SHOW CAPABILITY; WE WILL REMOVE THIS SOON

         if (isBgText)
            bgText.identity().move(-1.1+   Math.sin(model.time),
	                            2.2+.5*Math.cos(model.time),-2).scale(.1);
         else
            bgText.scale(0);
      }

      // WHEN A DRAWING IS FINISHED, IT MORPHS INTO ITS TARGET SHAPE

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

      // LOCAL STATE CHANGES TO COMPUTER OR WEARABLE FORCE ACTIVE SYNCHRONIZATION

      if (isDirty) {
         server.broadcastGlobal('cs2');
	 isDirty = false;
      }

      // ENSURE THAT SCENE STATE BETWEEN COMPUTER AND WEARABLE IS ALWAYS SYNCHRONIZED

      cs2 = server.synchronize('cs2');

      if (! isComputer) {

         // THE WEARABLE RESPONDS TO COMPUTER MOUSE EVENTS

         switch (cs2.input.state) {
	 case 'press':
	    cs2.input.state = 'down';
	    isDirty = true;
	    break;
	 case 'release':
	    cs2.input.state = 'up';
	    isDirty = true;
	    break;
	 }
      }

      if (! isComputer || fakeXR) {

         // THE WEARABLE DISPLAYS ANY HELPFUL MESSAGES FOR THE PRESENTER

         while (messages.nChildren() > 0)
            messages.remove(0);
         if (mode == 'modify')
            messages.addText(cs2.input.gesture==ADJUST ? 'adjust'
	                   : cs2.input.gesture==COLOR  ? 'color'
	                   : cs2.input.gesture==DELETE ? 'delete'
	                   : cs2.input.gesture==MOVE   ? 'move'
	                   : cs2.input.gesture==SCALE  ? 'scale'
	                   : cs2.input.gesture==YAW    ? 'yaw'
			   : '').color(.5,.75,1);
      }

      // EVERY ANIMATION FRAME, REBUILD THE USER'S DRAWING FROM THE SCENE STATE

      if (cs2.strokes.length > 0 && cs2.strokes[0].length == 1)
         showStrokes = true;

      while (strokes.nChildren() > 0)
         strokes.remove(0);
      if (showStrokes)
         for (let n = 0 ; n < cs2.strokes.length ; n++)
	    if (cs2.strokes[n].length >= 2)
               strokes.add(clay.strokeForm(cs2.strokes[n], .006, 'stroke'+n)).color(objectColor);

      // EVERY ANIMATION FRAME, REBUILD ALL 3D OBJECTS FROM THE SCENE STATE

      let evalParams = (text, values) => {
         let parts = text.split('$');
	 text = parts[0];
	 for (let n = 1 ; n < parts.length ; n++) {
	    let i = parts[n].charCodeAt(0) - 48;
	    let value = i >= 0 && i < values.length ? values[i] : '0.0';
	    text += value + parts[n].substring(1);
	 }
	 return text;
      }

      while(objects.nChildren() > 0)
         objects.remove(0);
      for (let n = 0 ; n < cs2.objects.length ; n++) {
         let obj = cs2.objects[n];
	 let object;
	 switch (obj.form) {
	 case 'textWindow':

	    object = objects.add();
	    let text = obj.value.text;
	    let index = obj.value.index;

	    // SHOW TEXT

	    object.addText(padText(text,30,15)).move(-1,1,0).scale(1/15);

	    // SHOW CURSOR

	    let lines = text.split('\n');
	    loop:
	    for (let row=0, i=0 ; row < lines.length ; row++)
	    for (let col=0 ; col <= lines[row].length ; col++, i++)
	       if (i == index) {
	          object.add('cube').color(0,1,2).opacity(.4)
			.move((col+.5)/15-1,1-(2*row+1)/15,0).scale(1/30,1/15,1/3000);
	          break loop;
	       }

            break;
	 case 'slider':
	    object = objects.add();
	    object.add('tubeZ').move(0,obj.value,0).scale(.1);
	    object.add('cube').scale(.05,1.05,.049);
	    object.add('cube').scale(.025,1.025,.05).color(0,0,0).dull();
            break;
	 default:
	    let p0 = cg.round(model.time, 2);

            let codeToInsert = evalParams(shaderCode, [cg.round(sliderValue,2)]);
            object = objects.add(obj.form);
	    if (obj.form == 'sphere') {
	       object.flag('uMyShader');
	       object.customShader(`
	       uniform int uMyShader;
	       -----------------------
	       if (uMyShader == 1) {
	          ${codeToInsert}
	       }
	       `);
	    }
	    break;
         }
         object.move(obj.move).turnY(obj.yaw).scale(obj.scale).color(obj.color);
      }

      // RELAY KEYBOARD EVENTS FROM THE COMPUTER TO THE WEARABLE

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

   // TRANSFORM THE VIRTUAL WORLD COORDINATES

   let transformWorldCoords = m => { 
      worldCoords = cg.mMultiply(worldCoords, m);
      clay.root().setMatrix(worldCoords); 
      clay.inverseRootMatrix = cg.mInverse(worldCoords);
   }

   let padText = (text, nCols=1, nRows=1) => {
      let lines = text.split('\n');
      for (let row = 0 ; row < lines.length ; row++)
         while (lines[row].length < nCols)
            lines[row] += ' ';
      while (lines.length < nRows-1)
         lines.push('');
      text = '';
      for (let row = 0 ; row < lines.length ; row++)
         text += lines[row] + '\n';
      return text;
   }
}


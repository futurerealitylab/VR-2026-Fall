import * as cg from '../render/core/cg.js';
import { videoBackground2 } from '../render/core/videoBackground2.js';
import { MatchCurves } from '../render/core/matchCurves3D.js';
import { virtualCursorOn, virtualCursorIsOn } from '../util/virtualCursor.js';

/*
   We should each select a computer graphics topic
   to build 3D interactive ClearSpace content for:

KEN	GPU vertex and fragment shaders
JAMES	Ray tracing, Phong reflectance
	Shadows, reflection, refraction, fog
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
JOSH	Knot theory
	Mixed reality with SO-101 robot
	Mixed reality with Chessnut Move to teach sorting
*/

// THE EIGHT PRINCIPAL COMPASS DIRECTIONS

const _E=1, _NE=2, _N=3, _NW=4, _W=5, _SW=6, _S=7, _SE=8;

let sequence = 'slidesKen';

virtualCursorOn(canvas);

// THE USER SELECTS A MODIFY MODE BY SWIPING IN A COMPASS DIRECTION

const MOVE=_E, LINK=_NE, SCALE=_N, ADJUST=_NW, ROTATE=_W, DELETE=_SW, COLOR=_S;

let initState = () =>
window.cs2 = {
   strokes: [],
   objects: [],
   links  : [],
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
   //let isComputer = navigator.userAgent.toLowerCase().includes('33.0.0');
   let isComputer = !window.isHeadset;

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
  uTime*vec3(0.,_[0],.4));`;

   // DEFINE SOME USEFUL SKETCH SHAPES

   let curve = {};

   curve.NPNNPNPP = [ [-1,1,0],[-1,-1,0],[1,-1,0],[1,1,0] ];

   curve.squareNNCW  = [ [-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0] ];
   curve.squareNNCCW = [ [-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0] ];

   curve.squareNPCW  = [ [-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0] ];
   curve.squareNPCCW = [ [-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0] ];

   curve.squarePPCW  = [ [ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0] ];
   curve.squarePPCCW = [ [ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0] ];

   curve.squarePNCW  = [ [ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0] ];
   curve.squarePNCCW = [ [ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0] ];

   curve.line0N0P = [ [ 0,-1,0],[ 0, 1,0] ];
   curve.line0P0N = [ [ 0, 1,0],[ 0,-1,0] ];
   curve.lineN0P0 = [ [-1, 0,0],[ 1, 0,0] ];
   curve.lineP0N0 = [ [ 1, 0,0],[-1, 0,0] ];

   curve.circle0NCW  = [];
   curve.circle0NCCW = [];
   curve.circle0PCW  = [];
   curve.circle0PCCW = [];
   curve.circleN0CW  = [];
   curve.circleN0CCW = [];
   curve.circleP0CW  = [];
   curve.circleP0CCW = [];

   for (let n = 0 ; n <= 30 ; n++) {
      let theta = 2 * Math.PI * n / 30, c = Math.cos(theta), s = Math.sin(theta);

      curve.circle0NCW .push([-s,-c, 0]);
      curve.circle0NCCW.push([ s,-c, 0]);
      curve.circle0PCW .push([ s, c, 0]);
      curve.circle0PCCW.push([-s, c, 0]);

      curve.circleN0CW .push([-c, s, 0]);
      curve.circleN0CCW.push([-c,-s, 0]);
      curve.circleP0CW .push([ c,-s, 0]);
      curve.circleP0CCW.push([ c, s, 0]);
   }

   curve.arcE = [];
   curve.arcN = [];
   curve.arcW = [];
   curve.arcS = [];
   for (let n = 0 ; n <= 30 ; n++) {
      let t = n / 30;
      curve.arcE.push([2*t-1, t*(1-t), 0]);
      curve.arcN.push([t*(1-t), 2*t-1, 0]);
      curve.arcW.push([1-2*t, t*(t-1), 0]);
      curve.arcS.push([t*(t-1), 1-2*t, 0]);
   }

   let createLinkPath = link => {
      let path = [];
      let i = findObjectIndexFromID(link.A);
      let j = findObjectIndexFromID(link.B);
      if (i >= 0 && j >= 0 && i != j) {
         let objA = cs2.objects[i], sA = objA.scale[0];
         let objB = cs2.objects[j], sB = objB.scale[0];
         let A = objA.move;
         let B = objB.move;
	 let U = cg.normalize(cg.subtract(B, A));
	 let V = cg.normalize(cg.cross([0,0,1], U));
	 A = cg.add(A, cg.scale(cg.add     (V,U), sA));
	 B = cg.add(B, cg.scale(cg.subtract(V,U), sB));
	 V = cg.scale(V, .5 * cg.distance(A,B));
         for (let n = 0 ; n <= 30 ; n++) {
            let t = n / 30;
            path.push(cg.add(cg.mix(A, B, t), cg.scale(V, t * (1-t))));
         }
      }
      return path;
   }

   // CONVERT HAND-DRAWN SKETCHES TO 3D OBJECTS IN THE SCENE

   let matchCurves = new MatchCurves();

   let sketch = {
      textWindow: curve.squareNPCW,
      cube      : curve.squareNNCW,
      slider    : curve.line0N0P,
      sphere    : curve.circle0PCW,
      torusZ    : curve.circleP0CW,
      tubeY     : curve.NPNNPNPP,
      tubeZ     : curve.circle0NCW,
      linkE     : curve.arcE,
      linkW     : curve.arcW,
      linkS     : curve.arcS,
   };

   let objectColor = [.5,.5,.5];
   let morphTime = 0, nextId = 0;

   for (let form in sketch)
      matchCurves.addGlyphFromCurves(form, [ sketch[form] ], (time, T) =>
         matchCurves.animate( () => {
	    morphTime = time;
            if (time == 0) {
	       switch (form) {
	       case 'linkE':
	       case 'linkN':
	       case 'linkW':
	       case 'linkS':
	          form = 'link';
	          break;
	       }
	       cs2.objects.push({
	          form: form,
		  id: nextId++,
		  yaw: 0,
		  pitch: 0,
		  value: 0
	       });
            }
            let obj = cs2.objects[cs2.objects.length-1];
            if (time < 1) {
	       if (form == 'link') {
		  let stroke = cs2.strokes[0];
		  if (stroke && stroke.length >= 2) {
		     let pointA = stroke[0];
		     let pointB = stroke[stroke.length-1];
		     let i = findObjectAtPoint(pointA);
		     let j = findObjectAtPoint(pointB);
		     if (i >= 0) obj.A = cs2.objects[i].id;
		     if (j >= 0) obj.B = cs2.objects[j].id;
		     obj.move = [0,0,0];
		     obj.scale = [1,1,1];
                     cs2.strokes.length = 0;
                  }
               }
	       else {
		  switch (form) {
	          case 'textWindow':
	             obj.output = { type: 'text', text: shaderCode, index: shaderCode.length };
		     break;
		  case 'slider':
	             obj.output = { type: 'value', value: 0 };
		     break;
                  }
                  obj.move = [T[0],T[1],T[2]];
                  obj.scale = [T[3],T[3],T[3]*time];
                  obj.color = objectColor;
               }
	       isDirty = true;
            }
	    else if (! obj.isFinishedMorphing) {
	       obj.isFinishedMorphing = true;
	       if (form != 'link')
                  obj.scale = [T[3],T[3],T[3]];
               cs2.strokes.length = 0;
	       morphTime = 0;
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
	       obj.output.value = Math.max(-1, Math.min(1, obj.output.value + dy));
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
	    case ROTATE:
	    {
	       let dx = p[0] - pos[hand][0];
	       let dy = p[1] - pos[hand][1];
	       let obj = cs2.objects[index[hand]];
	       obj.yaw   += 4 * dx;
	       obj.pitch -= 4 * dy;
            }
	    break;
	 }
	 isDirty = true;
      }
      pos[hand] = p.slice();
   }
   let press = p => {
      if (! p) return;

      mode = 'draw';
      cs2.strokes.length = 0;
      cs2.strokes.push([p]);
      morphTime = 0;
      isDirty = true;
   }
   let drag = p => {
      if (! p) return;

      cs2.strokes[cs2.strokes.length-1].push(p);
      isDirty = true;
   }
   let release = (p, hand) => {
      if (! p) return;

      if (mode == 'modify') {
         mode = null;
	 return;
      }
      if (cs2.strokes[0].length < 10) {
         click(p, hand);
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

   let findObjectAtPoint = pos => {
      for (let n = 0 ; n < objects.nChildren() ; n++) {
         let object = objects.child(n);
	 let m = cg.mInverse(object.getMatrix());
	 let p = cg.mTransform(m, pos);
	 if (p[0]*p[0] < 1 && p[1]*p[1] < 1 && p[2]*p[2] < 1)
	    return n;
      }
      return -1;
   }

   let findObjectIndexFromID = id => {
      for (let n = 0 ; n < cs2.objects.length ; n++)
         if (cs2.objects[n].id == id)
	    return n;
   }

   let click = (p, hand) => {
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
         let setGesture = g => cs2.input.gesture = g==cs2.input.gesture ? null : g;
         switch (key) {
         case 'a': setGesture(ADJUST); break;
         case 'c': setGesture(COLOR ); break;
         case 'd': setGesture(DELETE); break;
         case 'm': setGesture(MOVE  ); break;
         case 's': setGesture(SCALE ); break;
         case 'x': setGesture(PITCH ); break;
         case 'y': setGesture(ROTATE); break;
         case '-': setGesture(null  ); mode = null; isDirty = true; return;
         default : return;
	 }
	 mode = null;
         click(pos.right, 'right');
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

   let toScreen = e => 
      background.aspectRatio > 1.5 
      ? [ 1.44 * (e.clientX-110 - sw/2) / (sw),
         -1.44 * (e.clientY- 70 - sh/2) / (sw) + 1.3, 0 ]
      : [ 1.6 * (e.clientX - sw/2) / sw,
         -1.6 * (e.clientY - sh/2) / sw + 1.29, 0 ];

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
         switch (e.code) {
         case 'KeyF': fakeXR = ! fakeXR;
                   break; // Alt-f
         case 'KeyT': cs2.isTyping = 1 - cs2.isTyping;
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
	    let text = obj.output.text;
	    let i = obj.output.index;
	    let key = e.key;
	    switch (key) {
	    case 'Enter': key = '\n'; break;
	    }
	    switch (key) {
            case 'Shift':
	       break;
            case 'ArrowUp':
	       i = textUp(text, i);
	       break;
            case 'ArrowDown':
	       i = textDown(text, i);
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
	    obj.output.text = text;
	    obj.output.index = i;
	 }
      }

      delete cs2.keyDown[e.key];
      if (fakeXR)
         wearableKeyRelease(e.key);
      isDirty = true;
   }

   let textUp = (text, i) => {
      let j, k;
      for (j = i ; j > 0 && text.charAt(j-1) != '\n' ; j--) ;
      if (j == 0) return i;
      for (k = j-1 ; k > 0 && text.charAt(k-1) != '\n' ; k--) ;
      return k + Math.min(i-j, j-1-k);
   }

   let textDown = (text, i) => {
      let j, k, l;
      for (k = i+1 ; k < text.length && text.charAt(k-1) != '\n' ; k++) ;
      if (k == text.length) return i;
      for (j = i ; j > 0 && text.charAt(j-1) != '\n' ; j--) ;
      for (l = k ; l < text.length && text.charAt(l+1) != '\n' ; l++) ;
      return k + Math.min(i-j, l-k);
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

         messages.addText('PRESENTER VIEW').move(0,2,0);

         if (mode == 'modify')
            messages.addText(cs2.input.gesture==ADJUST ? 'adjust'
	                   : cs2.input.gesture==COLOR  ? 'color'
	                   : cs2.input.gesture==DELETE ? 'delete'
	                   : cs2.input.gesture==MOVE   ? 'move'
	                   : cs2.input.gesture==SCALE  ? 'scale'
	                   : cs2.input.gesture==ROTATE ? 'rotate'
			   : '').color(.5,.75,1);

         if (cs2.isTyping)
            messages.addText('typing mode').move(0,-2,0).scale(.7);
      }

      // EVERY ANIMATION FRAME, REBUILD THE USER'S DRAWING FROM THE SCENE STATE

      if (cs2.strokes.length > 0 && cs2.strokes[0].length == 1)
         showStrokes = true;

      while (strokes.nChildren() > 0)
         strokes.remove(0);
      if (showStrokes) {
         let isCharcoal = ! isComputer;
         for (let n = 0 ; n < cs2.strokes.length ; n++)
	    if (cs2.strokes[n].length >= 2) {
               let stroke = strokes.add(clay.ribbonForm(cs2.strokes[n],
	                           (isCharcoal ? .016 : .006) * (1-morphTime), 'stroke'+n))
		                   .color(isCharcoal ? objectColor : [0,0,0]);
               if (isCharcoal)
	          stroke.flag('uShimmer');
            }
      }

      // FOLLOW AND ACT ON ALL ACTIVE LINKS

      for (let n = 0 ; n < cs2.objects.length ; n++)
         cs2.objects[n].input = [];
      for (let n = 0 ; n < cs2.objects.length ; n++) {
         let obj = cs2.objects[n];
	 switch (obj.form) {
	 case 'link':
            let i = findObjectIndexFromID(obj.A);
            let j = findObjectIndexFromID(obj.B);
	    if (i >= 0 && j >= 0) {
	       let objA = cs2.objects[i];
	       let objB = cs2.objects[j];
	       if (objA.output)
	          objB.input.push(objA.output);
            }
            break;
	 case 'default':
            break;
	 }
      }

      // DISPLAY ALL OBJECTS, REBUILDING FROM THE SCENE STATE

      while(objects.nChildren() > 0)
         objects.remove(0);

      for (let n = 0 ; n < cs2.objects.length ; n++) {
         let obj = cs2.objects[n];
	 let object = objects.add();
	 switch (obj.form) {
	 case 'textWindow':

	    let text = obj.output.text;
	    let index = obj.output.index;

	    // SHOW TEXT

	    object.addText(padText(text,30,15)).move(-1,1,0).scale(1/15);

	    // SHOW CURSOR

            if (text != null && text.length > 0) {
	       let lines = text.split('\n');
	       loop:
	       for (let row=0, i=0 ; row < lines.length ; row++)
	       for (let col=0 ; col <= lines[row].length ; col++, i++)
	          if (i == index) {
	             object.add('cube').color(1,0,0).opacity(.3)
			   .move((2*col+1)/30-1, 1-(2*row+1)/15, 0)
			   .scale(1/30, 1/15, 1/3000);
	             break loop;
	          }
            }
            break;
	 case 'slider':
	    object.add('tubeZ').move(0,obj.output.value,0).scale(.1);
	    object.add('cube').scale(.05,1.05,.049);
	    object.add('cube').scale(.025,1.025,.05).color(0,0,0).dull();
            break;
	 case 'link':
            let path = createLinkPath(obj);
	    if (path.length > 0) {
               object.add(clay.ribbonForm(path, .005, 'link'+n)).color(0,0,0).dull();
	       let A = path[path.length-2];
	       let B = path[path.length-1];
	       let D = cg.scale(cg.normalize(cg.subtract(B,A)),.03);
	       B = cg.subtract(B,cg.scale(D,.7));
	       let vertexData = [
	          [B[0]+D[0]   ,B[1]+D[1]   ,B[2]+D[2], 0,0,1, 0,0],
	          [B[0]+D[1]*.6,B[1]-D[0]*.6,B[2]+D[2], 0,0,1, 0,0],
	          [B[0]-D[1]*.6,B[1]+D[0]*.6,B[2]+D[2], 0,0,1, 0,0],
	       ];
               clay.defineMesh('arrowHead'+n, clay.trianglesMesh(vertexData));
	       object.add('arrowHead'+n);
	    }
	    break;
	 default:
            object.add(obj.form);
	    let np = 0;
	    for (let n = 0 ; n < obj.input.length ; n++)
	       switch (obj.input[n].type) {
	       case 'text':
	          let code = obj.input[n].text;
	          object.flag('uCustomShader');
	          object.customShader(`
	             uniform int uCustomShader;
	             --------------------------
	             if (uCustomShader == 1) { ${code} }
		  `);
	          break;
	       case 'value':
                  object.param(np++, obj.input[n].value);
	          break;
               }
	    break;
         }
         object.move(obj.move)
	       .turnY(obj.yaw)
	       .turnX(obj.pitch)
	       .scale(obj.scale)
	       .color(obj.color);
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

   // PAD A MULTILINE TEXT STRING TO SPECIFIED COLS x ROWS

   let padText = (text, nCols=1, nRows=1) => {
      if (text == null || text.length == 0)
         return '';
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


import * as cg from '../render/core/cg.js';
import { videoBackground2 } from '../render/core/videoBackground2.js';
import { MatchCurves } from '../render/core/matchCurves3D.js';
import { curve } from '../render/core/curve.js';

const _E=1, _NE=2, _N=3, _NW=4, _W=5, _SW=6, _S=7, _SE=8; // 8 COMPASS DIRECTIONS

let sequence = 'slidesKen';

// THE USER SELECTS A MODIFY MODE BY SWIPING IN A COMPASS DIRECTION.

const MOVE=_E, SCALE=_N, ROTATE=_W, DELETE=_SW, COLOR=_S, CLEAR=_SE;

// INITIAL SHARED STATE BETWEEN COMPUTER AND HEADSET CLIENTS.

let initState = () => {
   let offset = window.cs ? cs.offset : [0,0,0];
   window.cs = {
      strokes   : [],
      objects   : [],
      action    : null,
      clicked   : -1,
      selected  : -1,
      offset    : offset
   };
}

initState();


// UTILITY FUNCTION TO PAD A MULTILINE TEXT STRING TO SPECIFIED COLS x ROWS.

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

export const init = async model => {

   let modifyMenu = padText(`\
      scale
        |
 turn --*-- move
delete  |  clear
      color`, 16, 5);

   clay.handsWidget.hide();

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
   window.interactMode = 4;

   // SET UP THE VIDEO OF THE PRESENTER THAT WILL BE SEEN ON THE COMPUTER.

   let background;     // background OBJECTS APPEAR BEHIND THE PRESENTER
   if (! isHeadset) {   // VIDEO WHEN IN FRONT OF A WHITE WALL OR WHITEBOARD.
      background = await videoBackground2(model);
      header.hidden = true;
      //window.isBackFace = true;
   }
   if (isHeadset)
      window.isBackFace = true;

   let isDirty = false, ST = null, timer;
   let fakeXR = false, isPenDown = false;

   // THIS IS EXAMPLE SHADER CODE, TO GET US STARTED.

   let shaderCode = `\
color *= .5
  + noise(2.*vAPos -
  uTime*vec3(0.,_[0],.4));`;

   // CREATE THE VISIBLE PATH OF A LINK BETWEEN TWO OBJECTS.

   let createLinkPath = link => {
      let path = [];
      let i = findObjectIndexFromID(link.A);
      let j = findObjectIndexFromID(link.B);
      if (i >= 0 && j >= 0 && i != j) {
         let objA = cs.objects[i], sA = objA.scale[0];
         let objB = cs.objects[j], sB = objB.scale[0];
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

   // CONVERT HAND-DRAWN SKETCHES TO 3D OBJECTS IN THE SCENE.

   let matchCurves = new MatchCurves();

   let sketch = {
      textWindow: curve.squareNPCW,
      cube      : curve.squareNNCW,
      slider    : curve.line0N0P,
      sphere    : curve.circle0PCW,
      torusZ    : curve.circleP0CW,
      tubeZ     : curve.circle0NCW,
   };

   let objectColor = [.5,.5,.5];
   let morphTime = 0, nextId = 0;

   // DEFINE THE MAPPINGS FROM FREE-HAND SKETCH TO OBJECT TYPE.

   for (let form in sketch)
      matchCurves.addGlyphFromCurves(form, [ sketch[form] ], (time, T) =>
         matchCurves.animate( () => {
            morphTime = time;
            if (time == 0) {
               cs.objects.push({
                  form: form,
                  id: nextId++,
                  yaw: 0,
                  pitch: 0,
               });
            }
            let obj = cs.objects[cs.objects.length-1];
            cs.selected = cs.objects.length-1;
            if (time < 1) {
               switch (form) {
               case 'textWindow':
                  obj.output = { type: 'text', text: shaderCode, index: shaderCode.length };
                  break;
               case 'slider':
                  obj.output = { type: 'value', value: 0 };
                  break;
               }
               obj.move  = [T[0],T[1],T[2]];
               obj.scale = [T[3],T[3],T[3]*time];
               obj.color = objectColor;
               isDirty = true;
            }
            else if (! obj.isFinishedMorphing) {
               obj.isFinishedMorphing = true;
               obj.scale = [T[3],T[3],T[3]];
               cs.strokes.length = 0;
               morphTime = 0;
               isDirty = true;
            }
         } )
      );

   // CREATE THE SCENE'S ROOT OBJECT AND ITS TOP LEVEL SUB-OBJECTS.

   let scene    = model.add();
   let strokes  = scene.add().dull();
   let objects  = scene.add();
   let messages = scene.add().move(0,1.8,0).scale(.02).color(1,1,1);
   let menus    = scene.add().color(1,1,1);

   // HANDLE ADVANCING THROUGH THE SLIDE DECK ON THE COMPUTER.

   let slide, slideIndex = 0;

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
   let loadFirstSlide = () => loadSlide(0);
   let loadLastSlide  = () => loadSlide(slides.length - 1);
   let loadNextSlide  = () => loadSlide((slideIndex + 1) % slides.length);
   let loadPrevSlide  = () => loadSlide((slideIndex + slides.length - 1) % slides.length);

   // ON THE HEADSET, RESPOND TO A FINGER OR A CONTROLLER MOVING IN 3D.

   let pos = {left: [0,0,0], right: [0,0,0]};
   let drawingHand = 'right';

   let removeLinksToID = id => {
      for (let n = 0 ; n < cs.objects.length ; n++) {
         let obj = cs.objects[n];
         if (obj.form == 'link')
            if (obj.A == id || obj.B == id)
               cs.objects.splice(n--, 1);
      }
   }

   // THE move() FUNCTION GETS CALLED EVERY ANIMATION FRAME.

   let prevFinger = [0,0,0];

   let move = () => {
      if (! finger)
         return;
      if (cs.action == null) {
         let n = findObjectAtPoint(finger);
         if (n >= 0)
            cs.selected = n;
      }
      if (cs.action == 'draw' || cs.action == 'vary')
         drag();
      if (cs.selected >= 0) {
         let motion = cg.subtract(finger, prevFinger);
         switch (cs.action) {
	    case CLEAR:
	    {
	       initState();
            }
	    break;
            case COLOR:
            {
               let obj = cs.objects[cs.selected];
               let clip = i => Math.max(0, Math.min(1, objectColor[i]));
               objectColor = cg.add([clip(0),clip(1),clip(2)], cg.scale(motion,4));
               obj.color = objectColor.slice();
            }
            break;
            case DELETE:
            {
               let id = cs.objects[cs.selected].id;
               cs.objects.splice(cs.selected, 1);
               removeLinksToID(id);
	       let n = cs.objects.length - 1;
	       while (n >= 0 && cs.objects[n].form == 'link')
	          n--;
               cs.selected = n;
               cs.action = null;
            }
            break;
            case MOVE:
            {
               let obj = cs.objects[cs.selected];
               obj.move = cg.add(obj.move, motion);
            }
            break;
            case ROTATE:
            {
               let obj = cs.objects[cs.selected];
               obj.yaw   -= 4 * motion[0];
               obj.pitch += 4 * motion[1];
            }
            break;
            case SCALE:
            {
               let obj = cs.objects[cs.selected];
               obj.scale = cg.scale(obj.scale, 1 + 2 * motion[1]);
            }
            break;
         }
         isDirty = true;
      }
      prevFinger = finger.slice();
   }

   let dragPoint = [0,0,0], dragCount = 0;

   let press = () => {
      if (cs.selected >= 0 && findObjectAtPoint(finger) == cs.selected) {
         cs.action = 'vary';
         dragPoint = finger.slice();
         dragCount = 0;
      }
      else {
         drawing = [finger];
         cs.action = 'draw';
         cs.strokes.length = 0;
         cs.strokes[0] = drawing;
         morphTime = 0;
      }
      isDirty = true;
   }
   let drag = () => {
      if (cs.action == 'vary') {
         let D = cg.subtract(finger, dragPoint);
         dragPoint = finger.slice();
         let obj = cs.objects[cs.selected];
         switch (obj.form) {
         case 'slider':
            obj.output.value = Math.max(-1,Math.min(1,obj.output.value + D[1]/obj.scale[1]));
            break;
         }
         dragCount++;
      }
      else
         cs.strokes[0] = drawing;

      isDirty = true;
   }
   let release = () => {
      if (cs.action == 'vary') {
         cs.action = null;
         if (dragCount < 20) {

            // CLICK ON AN OBJECT TO START LINK CREATION.

            if (cs.clicked < 0)
               cs.clicked = cs.selected;

            // THE LINK IS ONLY CREATED IF NEXT CLICK IS ON A DIFFERENT OBJECT.

            else if (cs.clicked != cs.selected) {

               // CREATE A LINK IF IT DOES NOT ALREADY EXIST.
               // IF THE LINK ALREADY EXISTS, THEN DELETE IT INSTEAD.

               let A = cs.objects[cs.clicked].id;
               let B = cs.objects[cs.selected].id;
               let createLink = true;
               for (let n = 0 ; n < cs.objects.length ; n++) {
                  let obj = cs.objects[n];
                  if (obj.form == 'link' && obj.A == A && obj.B == B) {
                     createLink = false;
                     cs.objects.splice(n, 1);
                     break;
                  }
               }
               if (createLink)
                  cs.objects.push({
                     form:'link',
                     id: nextId++,
                     A: A,
                     B: B,
                     move: [0,0,0],
                     scale: [1,1,1],
                     yaw: 0,
                     pitch: 0,
                  });
               cs.clicked = -1;
            }
         }
      }

      // FINISHED DRAWING A STROKE. MORPH IT INTO AN OBJECT.

      else {
         console.log('GOT HERE');
         cs.clicked = -1;
	 console.log(cs.strokes);
         ST = matchCurves.recognize(cs.strokes);
         cs.action = 'morph';
         timer = 0;
      }
      isDirty = true;
   }

   // FIND WHAT OBJECT, IF ANY, IS LOCATED AT THIS POINT IN SPACE.

   let findObjectAtPoint = pos => {
      for (let n = 0 ; n < cs.objects.length ; n++)
         if (cs.objects[n].form != 'link') {
            let object = objects.child(n);
            if (object) {
               let m = cg.mInverse(object.getMatrix());
               let p = cg.mTransform(m, pos);
               if (p[0]*p[0] < 1 && p[1]*p[1] < 1 && p[2]*p[2] < 1)
                  return n;
            }
         }
      return -1;
   }

   // FIND AN OBJECT GIVEN ITS UNIQUE ID.

   let findObjectIndexFromID = id => {
      for (let n = 0 ; n < cs.objects.length ; n++)
         if (cs.objects[n].id == id)
            return n;
   }

   // MOUSE DRAG ON THE TRACKPAD SETS ONE OF 9 GESTURE TYPES BY
   // A CLICK (gt=0) OR A STROKE IN E,NE,N,NW,W,SW,S,SE (gt=1-8).

   let parseGesture = (dx,dy) => {
      if (dx*dx + dy*dy < .01*.01)
         return null;
      return 1 + (4 * (13/8 + Math.atan2(dx,dy)/Math.PI) >> 0) % 8;
   }
   let mx, my;

   // FOR FAKE MODE, CONVERT FROM MOUSE COORDINATES TO A POINT IN SPACE.

   const sw = window.screen.width, sh = window.screen.height;

   let toScreen = e => [ 3.2 * (e.clientX - sw/2) / sw,
                        -3.2 * (e.clientY - sh/2) / sw + 1.57, 0 ];

   // USE COMPUTER TRACKPAD TO MAKE STROKES THAT ARE "HOT KEY" GESTURES.

   window.mousedown = e => {
      if (fakeXR)
         finger = toScreen(e);
      switch (e.button) {
      case 0:
         if (fakeXR)
	    drawing = [ finger ];
         penDown();
         break;
      case 1:
         break;
      case 2:
         cs.showModifyMenu = true;
	 isDirty = true;
         mx = finger[0];
         my = finger[1];
         break;
      }
   }
   window.mousemove = e => {
      if (fakeXR) {
         finger = toScreen(e);
	 if (cs.action == 'draw')
	    drawing.push(finger);
      }
   }
   window.mouseup = e => {
      if (fakeXR)
         finger = toScreen(e);
      switch (e.button) {
      case 0:
         if (fakeXR)
	    drawing.push(finger);
         penUp();
         break;
      case 1:
         break;
      case 2:
         delete cs.showModifyMenu;
         cs.action = parseGesture(finger[0]-mx, my-finger[1]);
	 isDirty = true;
         break;
      }
   }
   document.addEventListener('contextmenu', e => e.preventDefault());

   let penDown = () => {
       if (cs.action != 'draw' && cs.action != 'vary')
          press();
   }

   let penUp = () => {
      release();
   }

   // RESPOND TO KEY EVENTS ON THE COMPUTER KEYBOARD

   let keyDown = {};

   window.keydown = e => {
      keyDown[e.code] = true;
      if (keyDown.AltLeft || keyDown.AltRight) {
         switch (e.code) {
         case 'Space':
	    penDown();
            break;
         }
      }
   }
   window.keyup = e => {
      keyDown[e.code] = false;
      let setAction = action => cs.action = action == cs.action ? null : action;
      let xf = m => cs.viewMatrix = cg.mMultiply(cs.viewMatrix, m);

      // KEY EVENTS WHILE ALT KEY IS PRESSED ARE HOT KEY COMMANDS.

      if (keyDown.AltLeft || keyDown.AltRight) {
         switch (e.code) {
         case 'ArrowDown' : loadLastSlide() ; break;
         case 'ArrowLeft' : loadPrevSlide() ; break;
         case 'ArrowRight': loadNextSlide() ; break;
         case 'ArrowUp'   : loadFirstSlide(); break;
         case 'Backspace' : initState(); break;
         case 'Digit1'    : cs.offset[0] -= .05; break;
         case 'Digit2'    : cs.offset[0] += .05; break;
         case 'Digit3'    : cs.offset[1] -= .05; break;
         case 'Digit4'    : cs.offset[1] += .05; break;
         case 'Digit5'    : cs.offset[2] -= .05; break;
         case 'Digit6'    : cs.offset[2] += .05; break;
         case 'KeyC'      : setAction(COLOR ); break;
         case 'KeyD'      : setAction(DELETE); break;
         case 'KeyF'      : fakeXR = ! fakeXR; break;
         case 'KeyM'      : setAction(MOVE  ); break;
         case 'KeyR'      : setAction(ROTATE); break;
         case 'KeyS'      : setAction(SCALE ); break;
         case 'Space'     : penUp(); break;
         }
      }

      // ALL OTHER KEYSTROKES ARE SENT TO THE SELECTED OBJECT AS TEXT.

      else if (cs.selected >= 0) {
         let obj = cs.objects[cs.selected];
         if (obj.form == 'textWindow') {
            let text = obj.output.text;
            let i = obj.output.index;
            switch (e.code) {
            case 'AltLeft'   : break;
            case 'AltRight'  : break;
            case 'ArrowDown' : i = textDown(text, i); break;
            case 'ArrowLeft' : i = Math.max(0, i-1); break;
            case 'ArrowRight': i = Math.min(i+1, text.length); break;
            case 'ArrowUp'   : i = textUp(text, i); break;
            case 'Backspace' : text = text.slice(0,i-1) + text.slice(i--); break;
            case 'Enter'     : text = text.slice(0,i) + '\n' + text.slice(i++); break;
            case 'ShiftLeft' : break;
            case 'ShiftRight': break;
            default          : text = text.slice(0,i) + e.key + text.slice(i++); break;
            }
            obj.output.text = text;
            obj.output.index = i;
         }
      }
      isDirty = true;
   }

   // HANDLE USING ARROW KEYS TO MOVE TEXT UP OR DOWN BY ONE TEXT LINE.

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

   // THE MAIN ANIMATION LOOP

   let isFinger = false, finger = [0,0,0];

   let drawing = [];

   model.animate(() => {

      // IF THIS IS THE COMPUTER CLIENT:

      if (! isHeadset) {

         // PROCESS THE PRESENTER'S FINGER POSITION FETCHED FROM THE HEADSET.

         if (isFinger = clients.length > 1) {
            let headsetID = clients[clients[0] == clientID ? 1 : 0];
            let f = clientState.finger(headsetID,'right',1);
	    if (f) {
	       f = [f[0],f[1],-f[2]];
               if (cg.distance(f, finger) > 0) {
                  finger = f;
		  if (cs.action == 'draw')
		     drawing.push(finger);
               }
            }
         }

         move();

         // SHOW THE CURRENT LECTURE SLIDE IN THE BACKGROUND.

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

         // WHEN A DRAWING IS FINISHED, MORPH IT INTO ITS TARGET SHAPE.

         if (ST && cs.action == 'morph') {
            let prevTimer = timer;
            timer += 1.8 * model.deltaTime;
            if (timer < 1)                           // MORPH AFTER RECOGNIZING
               cs.strokes = matchCurves.mix(ST[0], ST[1], cg.ease(timer));
            else {
               let glyph = matchCurves.glyph(ST[2]); // ANIMATE AFTER MORPHING
               if (glyph.code) {
                  if (prevTimer < 1)
                     timer = 1;
                  glyph.code(timer - 1, ST[3]);
               }
               if (timer >= 2)
                  cs.action = null;
            }
            isDirty = true;
         }

         // FOLLOW ALL ACTIVE LINKS AND ACT ON THEM.

         for (let n = 0 ; n < cs.objects.length ; n++)
            cs.objects[n].input = [];
         for (let n = 0 ; n < cs.objects.length ; n++) {
            let obj = cs.objects[n];
            if (obj.form == 'link') {
               let i = findObjectIndexFromID(obj.A);
               let j = findObjectIndexFromID(obj.B);
               if (i >= 0 && j >= 0) {
                  let objA = cs.objects[i];
                  let objB = cs.objects[j];
                  if (objA.output) {
                     objB.input.push(objA.output);
                     isDirty = true;
                  }
               }
            }
         }

         // IF SCENE STATE CHANGES, FORCE SYNCHRONIZATION BETWEEN COMPUTER AND HEADSET.

         if (isDirty) {
            server.broadcastGlobal('cs');
            isDirty = false;
         }

         // SYNCHRONIZE SCENE STATE ON HEADSET WITH SCENE STATE ON THE COMPUTER.

         cs = server.synchronize('cs');
      }

      // ON THE HEADSET DISPLAY ANY HELPFUL MESSAGES FOR THE PRESENTER.

      if (isHeadset || fakeXR) {
         while (messages.nChildren() > 0)
            messages.remove(0);
         messages.addText('PRESENTER VIEW').move(0,2,0);
         messages.addText(cs.action == COLOR  ? 'color'
                        : cs.action == DELETE ? 'delete'
                        : cs.action == MOVE   ? 'move'
                        : cs.action == SCALE  ? 'scale'
                        : cs.action == ROTATE ? 'rotate'
                        : cs.action == null   ? ''
                        : cs.action);

         while (menus.nChildren() > 0)
            menus.remove(0);
         if (cs.showModifyMenu) {
	    menus.addText(modifyMenu).move(0,1.6,0).scale(.01).color(10,10,10);
	 }
      }

      // SET THE VIEWPOINT INTO THE SCENE FOR THE COMPUTER CLIENT

      if (! isHeadset)
         if (background.video.srcObject.getTracks()[0].label.indexOf('MacBook') >= 0)
            scene.identity().move(0,-1.6,-1).scale(2,2,1).move(cs.offset);     // MacBook webcam
	 else
            scene.identity().move(0,-2.75,0).scale(2.5,2.5,1).move(cs.offset); // External camera

      // SET THE VIEWPOINT INTO THE SCENE FOR THE PRESENTER'S CLIENT ON THE HEADSET.

      if (isHeadset)
         scene.identity().scale(1,1,-1);

      // AT EVERY ANIMATION FRAME, REBUILD THE USER'S DRAWING FROM THE SCENE STATE.

      while (strokes.nChildren() > 0)
         strokes.remove(0);
      let isCharcoal = ! isHeadset && ! fakeXR;
      for (let n = 0 ; n < cs.strokes.length ; n++)
         if (cs.strokes[n].length >= 2) {
            let stroke = strokes.add(clay.ribbonForm(cs.strokes[n],
                                (isCharcoal ? .016 : .006) * (1-morphTime), 'stroke'+n))
                                .color(isCharcoal ? objectColor : fakeXR ? [0,0,0] : [1,1,1]);
            if (isCharcoal)
               stroke.flag('uCharcoal');
         }

      // DISPLAY ALL OBJECTS, REBUILDING FROM THE SCENE STATE.

      while(objects.nChildren() > 0)
         objects.remove(0);
      for (let n = 0 ; n < cs.objects.length ; n++) {
         let obj = cs.objects[n];
         let object = objects.add();
         switch (obj.form) {
         case 'textWindow':

            let text = obj.output.text;
            let index = obj.output.index;

            // SHOW TEXT

            object.addText(padText(text,30,15)).move(0,1,0).scale(1/15)
	          .color(isHeadset ? [1,1,1] : [0,0,0]);

            // SHOW CURSOR

            if (text != null && text.length > 0) {
               let lines = text.split('\n');
               loop:
               for (let row=0, i=0 ; row < lines.length ; row++)
               for (let col=0 ; col <= lines[row].length ; col++, i++)
                  if (i == index) {
                     let cursor = object.add().color(1,0,0).move((2*col+1)/30-1, 1-(2*row+1)/15, 0).scale(1/30, 1/15, 1/3000);
                     cursor.add('cube').move(-1,0,0).scale(.2,1.1,1);
                     cursor.add('cube').move( 1,0,0).scale(.2,1.1,1);
                     cursor.add('cube').move(0,-1,0).scale(1,.1,1);
                     cursor.add('cube').move(0, 1,0).scale(1,.1,1);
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
            if (path.length >= 2) {
               object.add(clay.ribbonForm(path, .005, 'link'+n))
	             .color(isHeadset ? [10,10,10] : [0,0,0]);
               let A = path[path.length-2];
               let B = path[path.length-1];
               let D = cg.normalize(cg.subtract(B,A));
               let C = cg.normalize(cg.cross([0,0,1],D));
               D = cg.scale(D,.03);
               C = cg.scale(C,.02);
               B = cg.subtract(B,cg.scale(D,.7));
               let vertexData = [
                  [B[0]-C[0], B[1]-C[1], B[2]-C[2],  0,0,1,  0,0],
                  [B[0]+D[0], B[1]+D[1], B[2]+D[2],  0,0,1,  0,0],
                  [B[0]+C[0], B[1]+C[1], B[2]+C[2],  0,0,1,  0,0],
               ];
               clay.defineMesh('arrowHead'+n, clay.trianglesMesh(vertexData));
               object.add('arrowHead'+n)
	             .color(isHeadset ? [10,10,10] : [0,0,0]);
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

      // IF THERE IS A SELECTED OBJECT, HIGHLIGHT IT FOR THE PRESENTER.

      if (isHeadset || fakeXR) {
         let highlight = (n, color) => {
            if (n >= 0) {
               let obj = cs.objects[n];
               objects.add('cube').move(obj.move)
                                  .turnY(obj.yaw)
                                  .turnX(obj.pitch)
                                  .scale(cg.scale(obj.scale,1.05))
                                  .color(color).dull()
                                  .opacity(.5);
            }
         }
         highlight(cs.clicked , [10,0,0]);   // FIRST CLICK HIGHLIGHTS IN RED.
         highlight(cs.selected, [10,10,10]); // SELECTED OBJECT HIGHLIGHTS IN WHITE.
      }
   });
}


import { RadialMenu } from "../render/core/radialMenu.js";

let ITEMS = [
   { label: 'cube'  , form: 'cube'   , color: [1,0,0]},
   { label: 'sphere', form: 'sphere' },
   { label: 'torus' , form: 'torusZ' },
   { label: 'cone'  , form: 'coneY'  },
];

/*ITEMS = [
   { label: 'cube'     },
   { label: 'sphere' },
   { label: 'torus'  },
   { label: 'cone'   },
];*/

export const init = async model => {
    window.interactMode = 4; 
    let cube = model.add('cube');
    let menu = new RadialMenu(model, ITEMS);
    let hover = -1; 
    
    window.keyup = e =>{
        switch (e.key)
        {
            case 'o': menu.open([0,1.5,0]); break;
            case 'c': menu.close(); break;
            case 'ArrowRight': hover = (hover + 1) % ITEMS.length; break;
            case 'ArrowLeft' : hover = (Math.max(hover, 0) + ITEMS.length - 1) % ITEMS.length; break;
            case 'ArrowUp'   : hover = -1; break;
        }
    }

   model.animate(() => {
      //cube.identity().turnY(model.time).scale(.2);
      menu.update(hover);
   });


    
    
}


import { RadialMenu } from "../render/core/radialMenu.js";

const ITEMS = [
   { label: 'cube'  , form: 'cube'   },
   { label: 'sphere', form: 'sphere' },
   { label: 'torus' , form: 'torusZ' },
   { label: 'cone'  , form: 'coneY'  },
];

export const init = async model => {
    window.interactMode = 4; 
    let cube = model.add('cube');
    let menu = new RadialMenu(model, ITEMS);
    
    window.keyup = e =>{
        switch (e.key)
        {
            case 'o': menu.open([0,1.5,0]); break;
            case 'c': menu.close(); break;
        }
    }

   model.animate(() => {
      //cube.identity().turnY(model.time).scale(.2);
      menu.update();
   });


    
    
}


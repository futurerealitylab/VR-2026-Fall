import * as cg from "../render/core/cg.js";
export const init = async model => {
   model.animate(() => {
      while (model.nChildren() > 0)
         model.remove(0);
      let P = [];
      for (let n = 0 ; n < 5000 ; n++) {
         let t = n / 5000 * 2 * Math.PI;
         P.push([.2*Math.sin(3*t+.16*model.time)
	            + .2*cg.noise(Math.sin(8*t),Math.sin(10*t),model.time),
	         .2*Math.sin(4*t+.14*model.time),
		 .2*Math.sin(5*t+.12*model.time)]);
      }
      model.add(clay.strokeForm(P, .004, "s1"))
           .move(0,1.6,0).turnY(.1 * model.time).scale(1.5);
   });
}


/*
   This is a simple "hello world" example: A rotating cube.
*/

export const init = async model => {
   let cube = model.add('cube');
   clay.textForm('perfText', 20, 2);                
   model.add('perfText').textShader().move(-.5, 1, 0).scale(.1);
   let delT = 0;
   let framerate = 0;
   let avgDelta = 1/60;
   model.move(0,1.5,0).scale(.3).animate(() => {
      cube.identity().turnY(model.time).scale(.5);
      delT = model.deltaTime * 1000;
      avgDelta = .9 * avgDelta + .1 * model.deltaTime;
      framerate = 1/avgDelta;

      console.log("frameTime " + delT + "| Framerate " + framerate);
      clay.textSet('perfText', "Frametime " + avgDelta * 1000 +  "\nFramerate " + framerate);
      
   });
}


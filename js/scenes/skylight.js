export const init = async model => {
   let sky = model.add('cube').move(0,2.85,0).scale(1,.001,1)
                  .txtrSrc(1,'../media/textures/sky.jpg').txtr(1).flag('uSky');
   model.add('cubeXZ').move(0,2.725,0).scale(1,-.125,1).color(1,1.1,1.2);
}

// SHOW THE WEB CLIENT'S USER AGENT STRING ON SCREEN.
export const init = async model => {
   clay.textForm('ua', 150, 1);
   clay.textSet('ua', navigator.userAgent.toLowerCase());
   model.add('ua').textShader().move(-1.5,1.6,0).scale(.02);
}

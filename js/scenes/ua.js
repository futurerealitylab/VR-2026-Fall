// SHOW THE WEB CLIENT'S USER AGENT STRING ON SCREEN.
export const init = async model => {
   clay.textForm('ua', 150, 1);
   clay.textShader(model.add('ua').move(-1.5,1.6,0).scale(.02));
   clay.textSet('ua', navigator.userAgent.toLowerCase());
}

export let videoBackground2 = async (model, dNear=2, dFar=10, isGreenScreen) => {
      let w = 1280, h = 720, webcam = [], d = [dFar,dNear];
      webcam[0] = model.add('square2');
      let bgObj = model.add();
      webcam[1] = model.add('square2');
      const video = document.createElement('video');
      video.playsInline = true;
      video.autoplay = true;
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: w }, height: { ideal: h } },
        audio: false,
      });
      video.srcObject = videoStream;
      video._animate = true;
      await video.play();
      let customShader = `
         uniform int uWebcam, uCutout, uGreenScreen;
	 -------------------------------------------------
         if (uWebcam == 1)
            color = rgba.rgb;
	 //if (vUV.x < .5)
	    //color = vec3(.98,.91,.88);
         if (uCutout == 1) {
	    if (uGreenScreen == 1) {
	       if (color.g > color.r + color.b)
	          opacity = 0.01;
            }
	    else {
	       float gr = .9286, br = .8980;
	       float t = .17 - .1 * vUV.y;
	       if ( color.r > .5 && color.g > .5 && color.b > .5
	            && color.g/color.r > gr-t
	            && color.g/color.r < gr+t
	            && color.b/color.r > br-t
	            && color.b/color.r < br+t) {
	          opacity = 0.01;
               }
            }
         }
      `;
      model.txtrSrc(14, video);
      for (let i = 0 ; i < 2 ; i++)
         webcam[i].move(0,1.6,1-d[i]).scale(w/h*d[i],d[i],1)
	          .txtr(14).flag('uWebcam')
		  .customShader(customShader);
      webcam[1].flag('uCutout');
      if (isGreenScreen)
         webcam[1].flag('uGreenScreen');
      return bgObj;
}

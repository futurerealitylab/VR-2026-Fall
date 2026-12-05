export let videoBackground2 = async (model, dNear=2, dFar=10) => {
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
         uniform int uWebcam, uCutout;
	 -------------------------------------------------
         if (uWebcam == 1)
            color = rgba.rgb;
         if (uCutout == 1) {
	    if ( color.r > .5 && color.g > .5 && color.b > .5 &&
	         color.r/color.g > .75 && color.g/color.r > .75 &&
	         color.r/color.b > .75 && color.b/color.r > .75 &&
	         color.g/color.b > .75 && color.b/color.g > .75 ) {
	       opacity = 0.01;
            }
         }
      `;
      model.txtrSrc(14, video);
      for (let i = 0 ; i < 2 ; i++)
         webcam[i].move(0,1.6,1-d[i]).scale(w/h*d[i],d[i],1)
	          .txtr(14).flag('uWebcam')
		  .customShader(customShader);
      webcam[1].flag('uCutout');
      return bgObj;
}

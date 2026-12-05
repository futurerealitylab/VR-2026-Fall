export let videoBackground = async model => {
      let w = 1280, h = 720, d = 1.7;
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
      let webcam = model.add('square2').txtr(14).flag('uWebcam')
                        .move(0,1.8,1-d).scale(w/h*d,d,1);
      webcam.txtrSrc(14, video);
      webcam.customShader(`
         uniform int uWebcam;
	 -------------------------------------------------
         if (uWebcam == 1) {
            color = rgba.rgb;
	    if (color.r > .5 && color.g > .5 && color.b > .5 &&
	        color.r/color.g > .8 && color.g/color.r > .8 &&
	        color.r/color.b > .8 && color.b/color.r > .8 &&
	        color.g/color.b > .8 && color.b/color.g > .8)
	       ;//opacity = 0.1;
         }
      `);
}

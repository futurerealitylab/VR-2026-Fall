export let curve = {};

curve.NPNNPNPP = [ [-1,1,0],[-1,-1,0],[1,-1,0],[1,1,0] ];

curve.squareNNCW  = [ [-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0] ];
curve.squareNNCCW = [ [-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0] ];

curve.squareNPCW  = [ [-1, 1,0],[ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0] ];
curve.squareNPCCW = [ [-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0],[-1, 1,0] ];

curve.squarePPCW  = [ [ 1, 1,0],[ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0] ];
curve.squarePPCCW = [ [ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0],[ 1, 1,0] ];

curve.squarePNCW  = [ [ 1,-1,0],[-1,-1,0],[-1, 1,0],[ 1, 1,0],[ 1,-1,0] ];
curve.squarePNCCW = [ [ 1,-1,0],[ 1, 1,0],[-1, 1,0],[-1,-1,0],[ 1,-1,0] ];

curve.line0N0P = [ [ 0,-1,0],[ 0, 1,0] ];
curve.line0P0N = [ [ 0, 1,0],[ 0,-1,0] ];
curve.lineN0P0 = [ [-1, 0,0],[ 1, 0,0] ];
curve.lineP0N0 = [ [ 1, 0,0],[-1, 0,0] ];

curve.circle0NCW  = [];
curve.circle0NCCW = [];
curve.circle0PCW  = [];
curve.circle0PCCW = [];
curve.circleN0CW  = [];
curve.circleN0CCW = [];
curve.circleP0CW  = [];
curve.circleP0CCW = [];

for (let n = 0 ; n <= 30 ; n++) {
   let theta = 2 * Math.PI * n / 30, c = Math.cos(theta), s = Math.sin(theta);

   curve.circle0NCW .push([-s,-c, 0]);
   curve.circle0NCCW.push([ s,-c, 0]);
   curve.circle0PCW .push([ s, c, 0]);
   curve.circle0PCCW.push([-s, c, 0]);

   curve.circleN0CW .push([-c, s, 0]);
   curve.circleN0CCW.push([-c,-s, 0]);
   curve.circleP0CW .push([ c,-s, 0]);
   curve.circleP0CCW.push([ c, s, 0]);
}

curve.arcE = [];
curve.arcN = [];
curve.arcW = [];
curve.arcS = [];
for (let n = 0 ; n <= 30 ; n++) {
   let t = n / 30;
   curve.arcE.push([2*t-1, t*(1-t), 0]);
   curve.arcN.push([t*(1-t), 2*t-1, 0]);
   curve.arcW.push([1-2*t, t*(t-1), 0]);
   curve.arcS.push([t*(t-1), 1-2*t, 0]);
}


function drawA321V2Cabin(g,px,y0,isPort,painted=false,maskOnly=false){
 const {windows,doors}=__CABIN__[isPort?1:0];
 const X=x=>px(x/6.18),Y=v=>y0+256-v;
 function rounded(x,y,w,h,r,fill,stroke,line){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke();}
 }
 // Match the inner edge of the glass stroke. Doors and trim stay dark.
 if(maskOnly){
  for(const [x,v,h] of windows)rounded(X(x),Y(v),10.45,h-3.75,4.575,'#fff');
  return;
 }
 // ATR 72-600 painted cabin palette, scaled to the A321 window height.
 function glass(y,h){
  const gradient=g.createLinearGradient(0,y-h/2,0,y+h/2);
  gradient.addColorStop(0,'#143849');
  gradient.addColorStop(1,'#5a8391');
  return gradient;
 }
 for(const [x,v,h] of windows){
  rounded(X(x),Y(v),13.6,h,6,'#8c9fa1','#8c9fa1',.8);
  rounded(X(x),Y(v),11.3,h-2.9,5,glass(Y(v),h-2.9),'#8c9fa1',.85);
 }
 for(const [i,[x,w,top,bottom,v]] of doors.entries()){
  const cx=X(x),cy=Y((top+bottom)/2),width=w*2048/6.18,h=top-bottom;
  rounded(cx,cy,width,h,8,painted?null:'#f5f6f3',painted&&x< -1?'#cbd5d1':'#657479',1.6);
  rounded(cx,cy,width-4,h-5,7,null,'#c1cbcc',.9);
  rounded(cx,Y(v),10,14,4,glass(Y(v),14),'#8c9fa1',1.4);
  const hand=X(x+.016),level=cy+9;
  rounded(hand,level,15,5,2,'#d8dfe0','#92a1a6',.9);
  rounded(hand,level,10,1.8,.9,'#68777e');
  if(i===1||i===2)rounded(cx,cy+h/2-9,14,2,1,'#849397');
 }
}

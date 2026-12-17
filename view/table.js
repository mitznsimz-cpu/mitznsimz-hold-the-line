// Hold the Line: view/table.js. The tavern table the battle mat lies on: the wood, the candle and the things the players have left there.
// Drawn by OpenAI; sizes, places and candlelight tuned by Claude, December 2026. buildBoard() in view/board.js paints it once, when the board is
// laid out, before the mat, the tavern wall and the minis. Optional: without it, or if it fails, the table is plain planks.
var HTLTable = (function () {
  'use strict';
  var TAU = Math.PI * 2;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function rgba(r,g,b,a){return 'rgba('+r+','+g+','+b+','+a+')';}
  function ellipse(g,x,y,rx,ry,fill,stroke,lw,rot){
    g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,TAU);
    if(fill){g.fillStyle=fill;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1;g.stroke();}
  }
  function poly(g,p,fill,stroke,lw){
    g.beginPath();g.moveTo(p[0][0],p[0][1]);
    for(var i=1;i<p.length;i++)g.lineTo(p[i][0],p[i][1]);
    g.closePath();
    if(fill){g.fillStyle=fill;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1;g.stroke();}
  }
  function line(g,x,y,x1,y1,col,w){
    g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=col;g.lineWidth=w||1;g.stroke();
  }
  function round(g,x,y,w,h,r,fill,stroke,lw){
    r=Math.min(r,w/2,h/2);g.beginPath();
    g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);
    g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
    if(fill){g.fillStyle=fill;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1;g.stroke();}
  }
  function grad(g,x,y,x1,y1,stops){
    var d=g.createLinearGradient(x,y,x1,y1);
    stops.forEach(function(s){d.addColorStop(s[0],s[1]);});return d;
  }
  // Soft shadows without filters, blur buffers or canvas reads.
  function shadow(g,x,y,rx,ry,rot){
    g.save();g.translate(x+5,y+7);g.rotate(rot||0);g.scale(rx,ry);
    var d=g.createRadialGradient(0,0,.18,0,0,1.30);
    d.addColorStop(0,'rgba(9,5,3,.52)');d.addColorStop(.68,'rgba(9,5,3,.32)');
    d.addColorStop(1,'rgba(9,5,3,0)');
    ellipse(g,0,0,1.30,1.30,d);g.restore();
  }
  function arc(g,x,y,r,a,b,col,w){
    g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=col;g.lineWidth=w;g.stroke();
  }

  function wood(g,o){
    var W=o.W,H=o.H,r=o.rnd,c=o.cell;
    // Broad boards, consistent across screen sizes. No tiled little squares.
    var pw=clamp(c*1.17,44,116);
    var woods=[[53,36,25],[49,33,24],[57,39,27],[51,35,25],[55,37,26]];
    g.fillStyle='#322217';g.fillRect(0,0,W,H);
    var top=-r()*pw;
    for(var y=top,idx=0;y<H;y+=pw,idx++){
      var v=woods[Math.floor(r()*woods.length)],t=y+pw;
      var d=grad(g,0,y,0,t,[[0,rgba(v[0]-5,v[1]-4,v[2]-3,1)],
        [.08,rgba(v[0]+4,v[1]+3,v[2]+2,1)],
        [.48,rgba(v[0],v[1],v[2],1)],[.91,rgba(v[0]-2,v[1]-1,v[2],1)],
        [1,rgba(v[0]-9,v[1]-7,v[2]-5,1)]]);
      g.fillStyle=d;g.fillRect(0,y,W,pw);
      g.save();g.beginPath();g.rect(0,y+2,W,Math.max(0,pw-4));g.clip();
      // A few staggered butt joints, not a grid. Subtle wear at the seam.
      var length=Math.max(270,pw*6.7),x=(r()-.5)*length;
      while(x<W){
        g.fillStyle='rgba(12,8,5,.26)';g.fillRect(x,y,1.4,pw);
        g.fillStyle='rgba(198,152,103,.06)';g.fillRect(x+1.4,y,1,pw);
        x+=length*(.83+r()*.34);
      }
      var count=Math.ceil(pw/4.8);
      for(var k=0;k<count;k++){
        var gy=y+3+r()*(pw-6),a=(r()-.5)*pw*.19,b=(r()-.5)*pw*.17;
        var x0=-W*.06+r()*W*.27,x1=W*(.57+r()*.49);
        g.beginPath();g.moveTo(x0,gy);
        g.bezierCurveTo(x0+(x1-x0)*.30,gy+a,x0+(x1-x0)*.72,gy+b,x1,gy+(r()-.5)*pw*.09);
        g.strokeStyle=k%3?'rgba(8,5,3,.12)':'rgba(177,133,90,.085)';
        g.lineWidth=.6+r()*.7;g.stroke();
      }
      // Long irregular ribbons of grain, worn patches and a knot on
      // occasional boards. Keep contrasts well below a battle miniature.
      if(idx%3!==1){
        var kx=W*(.13+r()*.74),ky=y+pw*(.34+r()*.32),kr=pw*(.16+r()*.12);
        for(var k=0;k<4;k++){
          ellipse(g,kx,ky,kr*(1+k*.65),kr*(.28+k*.16),null,
            k%2?'rgba(164,120,78,.09)':'rgba(15,8,4,.18)',.8,(r()-.5)*.08);
        }
        ellipse(g,kx,ky,kr*.31,kr*.15,'rgba(14,8,5,.22)',null,0,.08);
      }
      for(var k=0;k<2;k++){
        var wx=r()*W,wy=y+pw*(.2+r()*.6),rx=pw*(1.2+r()*2.1),ry=pw*(.09+r()*.13);
        g.save();g.translate(wx,wy);g.scale(rx,ry);
        var wear=g.createRadialGradient(0,0,.12,0,0,1);
        wear.addColorStop(0,'rgba(184,139,91,.075)');wear.addColorStop(1,'rgba(184,139,91,0)');
        ellipse(g,0,0,1,1,wear);g.restore();
      }
      g.restore();
      g.fillStyle='rgba(10,6,4,.52)';g.fillRect(0,y,W,1.5);
      g.fillStyle='rgba(173,126,82,.09)';g.fillRect(0,y+1.5,W,.8);
    }
    // Sparse scratch pairs. Deliberately not a repeated, speckled texture.
    for(var j=0;j<Math.min(24,Math.ceil(W*H/42000));j++){
      var sx=r()*W,sy=r()*H,len=8+r()*31,dy=(r()-.5)*6;
      line(g,sx,sy,sx+len,sy+dy,'rgba(13,8,4,.23)',.7);
      line(g,sx,sy+1,sx+len*.86,sy+dy+1,'rgba(195,150,103,.085)',.65);
    }
    // Broad soft candle falloff from upper left, dark at the far edge.
    var R=Math.hypot(W,H)*.83;
    var light=g.createRadialGradient(W*.19,H*.12,0,W*.19,H*.12,R);
    light.addColorStop(0,'rgba(207,137,65,.105)');
    light.addColorStop(.5,'rgba(151,93,41,.035)');
    light.addColorStop(1,'rgba(11,7,5,.20)');
    g.fillStyle=light;g.fillRect(0,0,W,H);
  }

  // All props are authored in a roughly 100 x 100 local rectangle,
  // drawn from above, with muted edge reflections and a down-right shadow.
  function tankard(g,full){
    shadow(g,0,1,36,35);shadow(g,38,3,16,24);
    // Handle with a real hole, deliberately not a round game base.
    g.beginPath();g.ellipse(29,0,22,19,0,-1.17,1.17);
    g.strokeStyle='#332a22';g.lineWidth=12;g.stroke();
    g.strokeStyle='#6c5b48';g.lineWidth=7;g.stroke();
    g.beginPath();g.ellipse(29,0,22,19,0,-1.05,.10);
    g.strokeStyle='#8d7b64';g.lineWidth=1.4;g.stroke();
    ellipse(g,0,0,36,36,grad(g,-28,-30,29,32,[[0,'#91816b'],[.28,'#675b4d'],[.7,'#494139'],[1,'#302b26']]),'#332b23',1.7);
    ellipse(g,0,0,29.5,29.5,'#342b23','#ad9979',1.6);
    if(full){
      ellipse(g,0,0,27,27,'#79522e');
      g.beginPath();g.moveTo(-27,-2);g.bezierCurveTo(-30,-14,-18,-27,-7,-27);
      g.bezierCurveTo(3,-30,6,-20,14,-22);g.bezierCurveTo(25,-18,29,-11,26,-3);
      g.bezierCurveTo(17,0,19,9,9,7);g.bezierCurveTo(2,6,-5,15,-12,8);
      g.bezierCurveTo(-20,12,-24,4,-27,-2);g.closePath();g.fillStyle='#ac9672';g.fill();
      [[-16,-13,4],[3,-15,3],[-6,0,3],[17,-9,2],[-13,4,2]].forEach(function(b){
        ellipse(g,b[0],b[1],b[2],b[2]*.85,'#95805e','#baaa87',.7);
      });
      arc(g,0,0,23,.4,2.2,'rgba(171,115,51,.42)',1.6);
    }else{
      ellipse(g,0,0,26,26,grad(g,-22,-23,19,24,[[0,'#40372b'],[1,'#66503a']]));
      ellipse(g,1,3,16,15,'#4a3b2c','#786149',1.4);
      arc(g,0,0,23,-2.7,-1.1,'#8b7961',2);
      arc(g,1,3,11,.4,2.4,'#6b5134',2);
    }
    arc(g,0,0,34,-2.9,-1.10,'#b0a087',1.2);
  }
  function candle(g){
    shadow(g,0,1,40,33);
    // Dull scalloped dish, no bright golden coin rim.
    var p=[];for(var i=0;i<24;i++){var a=i*TAU/24,r=i%2?34:36;p.push([r*Math.cos(a),r*.87*Math.sin(a)]);}
    poly(g,p,grad(g,-31,-25,28,28,[[0,'#847159'],[1,'#483b2c']]),'#332b20',1.5);
    ellipse(g,0,0,29,24,'#554632','#8e795a',1.2);
    poly(g,[[-19,1],[-20,-10],[-13,-14],[-5,-19],[6,-17],[14,-10],[18,-2],[23,8],[17,15],[5,14],[-5,19],[-16,12]],'#a18a65','#6d5b43',1);
    ellipse(g,0,-2,17,16,grad(g,-12,-14,12,15,[[0,'#b5a17c'],[1,'#857050']]),'#867250',1);
    ellipse(g,-1,-2,8,7,'#806746');
    line(g,-1,1,0,-6,'#423323',2);
    // the flame, leaning a little; its light on the table is candlelight(), painted last
    ellipse(g,-1,-8,5.4,10,'#d98a35',null,0,-.22);
    ellipse(g,-.6,-6,3.2,6.6,'#f3c870',null,0,-.22);
    ellipse(g,-.2,-4,1.5,3.2,'#fff0c4',null,0,-.22);
  }
  function parchment(g){
    shadow(g,0,0,43,27,-.08);
    round(g,-40,-19,80,38,8,grad(g,0,-19,0,19,[[0,'#a99470'],[.35,'#c0a883'],[.8,'#a58b63'],[1,'#7c6648']]),'#635137',1.5);
    ellipse(g,-39,0,8,19,'#9b815d','#675237',1.2);
    ellipse(g,39,0,9,19,'#88704e','#5e4b33',1.1);
    g.beginPath();g.ellipse(39,0,5.5,14,0,-2.1,2.6);g.strokeStyle='#b6a07b';g.lineWidth=1.1;g.stroke();
    g.beginPath();g.ellipse(39,1,2.7,8,0,0,TAU);g.strokeStyle='#70583c';g.stroke();
    round(g,-5,-20,9,40,2,'#68513a','#4c3826',.8);
    line(g,-2,-18,-2,18,'#a88d60',1);
    g.beginPath();g.moveTo(-1,1);g.bezierCurveTo(-25,-14,-26,11,-1,3);
    g.bezierCurveTo(19,-15,22,8,-1,3);g.strokeStyle='#56412c';g.lineWidth=2.6;g.stroke();
    line(g,-1,2,-11,24,'#6e5436',2.2);line(g,-1,2,14,18,'#6e5436',2.2);
    // Creases, not writing.
    line(g,-30,-14,-14,-12,'rgba(94,70,42,.29)',.8);
    line(g,10,13,28,10,'rgba(94,70,42,.29)',.8);
  }
  function die(g,x,y,s,ang,pips){
    g.save();g.translate(x,y);g.rotate(ang);
    shadow(g,0,0,s*.52,s*.48);
    round(g,-s/2+1,-s/2+2,s,s,3,'#6a583e','#4f4030',1);
    round(g,-s/2,-s/2,s,s,3,grad(g,-s/2,-s/2,s/2,s/2,[[0,'#a79371'],[1,'#8b7858']]),'#66543b',1.2);
    var q=s*.235, pts=pips===3?[[-q,-q],[0,0],[q,q]]:pips===2?[[-q,-q],[q,q]]:[[-q,-q],[q,-q],[-q,q],[q,q],[0,0]];
    pts.forEach(function(p){ellipse(g,p[0],p[1],s*.075,s*.075,'#534330');});
    g.restore();
  }
  function diceBag(g){
    shadow(g,-13,-5,31,31,-.20);
    g.beginPath();g.moveTo(-28,-29);g.quadraticCurveTo(-43,-23,-42,-1);
    g.quadraticCurveTo(-44,27,-14,30);g.quadraticCurveTo(17,33,20,9);
    g.quadraticCurveTo(22,-7,6,-21);g.lineTo(13,-33);g.quadraticCurveTo(-4,-38,-18,-31);g.closePath();
    g.fillStyle=grad(g,-37,-30,17,31,[[0,'#896044'],[.55,'#69452f'],[1,'#4c3324']]);g.fill();
    g.strokeStyle='#4c3324';g.lineWidth=1.6;g.stroke();
    ellipse(g,-4,-26,18,8,'#543826','#9c7554',1.2,-.16);
    g.beginPath();g.moveTo(-24,-23);g.quadraticCurveTo(-6,-12,13,-23);g.strokeStyle='#aa8a61';g.lineWidth=2.5;g.stroke();
    line(g,5,-19,24,-8,'#8b6e4b',2);
    g.beginPath();g.moveTo(-27,-9);g.quadraticCurveTo(-33,10,-20,19);
    g.strokeStyle='#4e3426';g.lineWidth=1.3;g.stroke();
    die(g,24,10,19,.28,3);die(g,38,34,17,-.35,5);die(g,8,34,15,.57,2);
  }
  function plateFood(g){
    shadow(g,0,0,40,39);
    ellipse(g,0,0,40,38,grad(g,-30,-30,28,30,[[0,'#89785e'],[1,'#554735']]),'#3b3023',1.5);
    ellipse(g,0,0,32,30,'#74634b','#9e8a67',1.2);
    // Uneven crust, torn crumb surface. Cheese is a wedge, not a gold disc.
    poly(g,[[-26,-8],[-21,-23],[-9,-28],[8,-24],[13,-13],[5,1],[-5,10],[-20,6]],'#785033','#4f3626',1.5);
    poly(g,[[-21,-10],[-17,-21],[-8,-23],[5,-20],[8,-13],[0,-2],[-6,4],[-17,2]],'#b49a72','#8e704c',.8);
    [[-11,-13,2],[-4,-16,1.6],[-14,-4,1.2],[1,-9,1.4]].forEach(function(p){ellipse(g,p[0],p[1],p[2],p[2]*.75,'#8c714e');});
    poly(g,[[8,2],[27,7],[9,27],[-1,18]],'#80613c','#5f482f',1);
    poly(g,[[8,-3],[27,3],[9,22],[-1,13]],'#b5a076','#8e774e',1);
    ellipse(g,12,8,2.5,2,'#998154');ellipse(g,7,14,2,2,'#9d865b');
    [[-24,16],[-18,19],[-15,26],[20,-12]].forEach(function(p){ellipse(g,p[0],p[1],2.3,1.6,'#9d8057',null,0,.3);});
  }
  function bookInk(g){
    shadow(g,-11,4,30,39,.12);
    g.save();g.translate(-13,2);g.rotate(-.18);
    round(g,-25,-34,50,68,3,'#503a29','#30251d',1.6);
    round(g,-21,-30,45,62,2,'#9e8967');
    round(g,-25,-34,49,65,3,grad(g,-22,-30,24,30,[[0,'#825a40'],[1,'#58402d']]),'#443021',1.4);
    line(g,-17,-31,-17,28,'#4f3526',2);
    line(g,-13,-26,16,-26,'#987253',1);line(g,-13,23,16,23,'#987253',1);
    g.restore();
    shadow(g,29,12,17,15);
    round(g,14,-4,29,29,6,'#655849','#3f352a',1.3);
    ellipse(g,28,10,10,10,'#4a3a29','#93816a',1.3);
    ellipse(g,28,10,6.5,6.5,'#251e18');
    // Quill, laid diagonally, broad cream feather with cut barbs.
    g.beginPath();g.moveTo(18,0);g.quadraticCurveTo(22,-34,47,-44);
    g.quadraticCurveTo(45,-27,38,-15);g.lineTo(33,-13);g.lineTo(32,-7);
    g.quadraticCurveTo(25,-5,18,0);g.closePath();g.fillStyle='#a49375';g.fill();
    line(g,12,10,43,-38,'#68573f',1.5);
    [[26,-10,37,-22],[30,-18,40,-29],[34,-26,44,-35]].forEach(function(p){line(g,p[0],p[1],p[2],p[3],'#7c6b51',.8);});
  }
  function keyNuts(g){
    shadow(g,-8,0,32,18,-.3);
    g.save();g.rotate(-.35);
    ellipse(g,-25,0,12,12,null,'#8a775a',5.4);
    line(g,-14,0,27,0,'#79674d',6);line(g,-13,-1.6,26,-1.6,'#a18b65',1);
    poly(g,[[12,0],[27,0],[27,13],[19,13],[19,8],[12,8]],'#7d6b50','#534432',1);
    g.restore();
    [[15,23,.4],[33,-21,-.3],[-13,28,1.2]].forEach(function(p){
      g.save();g.translate(p[0],p[1]);g.rotate(p[2]);
      shadow(g,0,0,8,6);ellipse(g,0,0,8,6,'#806044','#4f3827',1);
      line(g,-5,0,5,0,'#ad8a60',1);g.restore();
    });
  }
  function paw(g){
    // Single subtle branded burn, not a token or printed UI emblem.
    ellipse(g,0,7,13,10,'rgba(18,10,6,.53)','rgba(130,87,49,.20)',1.2);
    [[-15,-6,-.40],[-5,-14,-.14],[5,-14,.14],[15,-6,.40]].forEach(function(p){
      ellipse(g,p[0],p[1],4.8,6.6,'rgba(18,10,6,.53)','rgba(130,87,49,.20)',.9,p[2]);
    });
  }
  function mugMark(g){
    // Broken overlapping arcs, not an unbroken disc.
    arc(g,0,0,23,-2.7,.45,'rgba(16,9,5,.25)',2.2);
    arc(g,0,0,24.5,.66,2.7,'rgba(16,9,5,.19)',1.7);
    arc(g,0,0,22,-2.4,-.75,'rgba(155,109,62,.12)',1);
  }

  // Free strips, based on the working example, expanded to exclude
  // the whole mat/tavern union and the mat's surrounding margin.
  function spots(o){
    var m=o.mat,t=o.tavern,e=Math.max(2,o.cell*.12);
    var x0=Math.min(m.x,t.x),x1=Math.max(m.x+m.w,t.x+t.w);
    var y0=Math.min(m.y,t.y),y1=Math.max(m.y+m.h,t.y+t.h);
    function rect(x,y,w,h,name){
      var X=clamp(x,0,o.W),Y=clamp(y,0,o.H);
      return {x:X,y:Y,w:Math.max(0,clamp(x+w,0,o.W)-X),h:Math.max(0,clamp(y+h,0,o.H)-Y),name:name};
    }
    // Top row minis may overhang by .6 cell. Keep a further .08 cell
    // buffer for outlines and shadows. Leave central message regions clear.
    var top=Math.max(0,m.y-o.cell*.68);
    return [rect(0,0,o.W,Math.min(y0-e,top),'top'),
      rect(0,y1+e,o.W,o.H-y1-e,'bottom'),
      rect(0,y0-e,x0-e,y1-y0+2*e,'left'),
      rect(x1+e,y0-e,o.W-x1-e,y1-y0+2*e,'right')];
  }
  var props={
    ale:function(g){tankard(g,true);},empty:function(g){tankard(g,false);},
    candle:candle,map:parchment,dice:diceBag,food:plateFood,book:bookInk,key:keyNuts
  };
  // (x, y): the middle of a prop; size in pixels. It may run off the edge of the picture or tuck under the mat, which is painted
  // afterwards.
  var FLAME=null;
  function put(g,name,x,y,size,turn){
    g.save();g.translate(x,y);g.rotate(turn||0);g.scale(size/108,size/108);
    if(name==='paw'){g.scale(1.25,1.25);paw(g);}else if(name==='mark')mugMark(g);else props[name](g);
    g.restore();if(name==='candle')FLAME={x:x,y:y,r:size};
  }
  function layout(g,o){
    var a=spots(o),top=a[0],bot=a[1],left=a[2],right=a[3],c=o.cell,W=o.W,H=o.H;
    var side=Math.min(left.w,right.w),above=o.mat.y-c*.12,below=bot.h;
    if(side>=Math.max(34,Math.max(top.h,bot.h)*.78)){
      // room at the sides: phones and tablets
      var tight=side<110,s=tight?side*1.3:clamp(side*.62,60,c*1.6),lx=tight?side*.40:side*.46,rx=W-lx;
      put(g,'ale',lx,left.y+left.h*.17,s,-.5);
      put(g,'candle',W-(tight?side*.36:side*.56),left.y+left.h*(tight?.36:.15),s*.95,.1);
      put(g,'map',rx+(tight?side*.10:side*.06),left.y+left.h*.80,s*1.12,tight?1.15:.42);
      if(tight){put(g,'dice',lx+side*.06,left.y+left.h*.73,s*.95,-.2);put(g,'paw',side*.5,left.y+left.h*.46,side*.62,-.12);}
      else{put(g,o.horiz?'key':'food',lx-side*.08,left.y+left.h*.82,s*1.08,-.2);put(g,'paw',side*.62,left.y+left.h*.5,clamp(c*.7,30,64),-.12);
        put(g,'mark',W-side*.36,left.y+left.h*.47,s*1.1,0);if(!o.horiz)put(g,'dice',W-side*.62,left.y+left.h*.60,s*.8,.3);}
    }else if(Math.max(above,below)>=40){
      // room above and below: desktops. The corners, so heroes' heads and the messages in the middle have nothing behind them.
      var st=Math.min(c*1.3,above*1.25),sb=Math.min(c*1.25,below*1.5);
      if(above>=40){var ty=Math.min(above*.5,above-st*.40);
        put(g,'ale',c*.62,ty,st,-.35);put(g,'candle',W-c*.75,ty,st*.95,.1);
        if(above>c*1.5)put(g,'dice',W-c*2.3,above*.40,st*.85,.2);
        put(g,'paw',c*2.05,Math.min(above*.42,c*.55),clamp(c*.56,28,62),-.16);}
      if(below>=40){var by=H-Math.min(below*.5,below-sb*.40);
        put(g,below>c*1.2?'food':'dice',c*.66,by,sb,-.25);put(g,below>c*1.2?'book':'map',W-c*.8,by,sb*1.08,below>c*1.2?.16:.14);
        put(g,'mark',W-c*2.5,by,sb*.9,0);}
    }
  }
  // What the candle lights: the wood and what stands near it.
  function candlelight(g,o){
    if(!FLAME)return;var R=Math.max(FLAME.r*2.6,o.cell*1.7),d=g.createRadialGradient(FLAME.x,FLAME.y,0,FLAME.x,FLAME.y,R),k=o.dark?1:.8;
    d.addColorStop(0,rgba(255,170,80,.34*k));d.addColorStop(.25,rgba(240,145,62,.17*k));d.addColorStop(1,rgba(220,120,45,0));
    g.globalCompositeOperation='lighter';g.fillStyle=d;g.fillRect(FLAME.x-R,FLAME.y-R,R*2,R*2);g.globalCompositeOperation='source-over';
  }

  return {
    spots:spots,
    paint:function(g,o){
      if(!o||!(o.W>0&&o.H>0&&o.cell>0))return;
      g.save();
      try{
        g.globalAlpha=1;g.globalCompositeOperation='source-over';
        g.lineCap='round';g.lineJoin='round';
        g.shadowColor='rgba(0,0,0,0)';g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
        FLAME=null;wood(g,o);layout(g,o);
        // Finish with one quiet wash, before the battle layer is drawn.
        // Dark battles have much less table light, including the props.
        if(o.dark){g.fillStyle='rgba(10,7,5,.48)';g.fillRect(0,0,o.W,o.H);}
        candlelight(g,o);
      }finally{g.restore();}
    }
  };
}());

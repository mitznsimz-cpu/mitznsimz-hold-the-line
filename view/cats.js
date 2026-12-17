// Hold the Line: view/cats.js. The picture in the cats' corner: Mitz and Simz by the hearth, taking turns on watch. The one on watch is ready
// to pounce, or has a paw on a mini; the other sleeps or lazes. Drawn by OpenAI; firelight by Claude, December 2026. They are the same two cats
// as in the Delve's temple and shop (its msdd_scenes.js). showCats() in view/tavern.js puts it up. Optional: without it, or if it fails, words only.
var HTLCats=(function(){
  'use strict';
  var TAU=2*Math.PI;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function lg(g,x,y,X,Y,st){var d=g.createLinearGradient(x,y,X,Y);st.forEach(function(s){d.addColorStop(s[0],s[1]);});return d;}
  function rg(g,x,y,r,st){var d=g.createRadialGradient(x,y,0,x,y,r);st.forEach(function(s){d.addColorStop(s[0],s[1]);});return d;}
  function rect(g,x,y,w,h,f){g.fillStyle=f;g.fillRect(x,y,w,h);}
  function ell(g,x,y,rx,ry,f,s,l,rot){g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,TAU);if(f){g.fillStyle=f;g.fill();}if(s){g.strokeStyle=s;g.lineWidth=l||1;g.stroke();}}
  function path(g,p,f,s,l){
    g.beginPath();
    for(var i=0;i<p.length;){
      var c=p[i++];
      if(c==='M')g.moveTo(p[i++],p[i++]);
      else if(c==='L')g.lineTo(p[i++],p[i++]);
      else if(c==='Q')g.quadraticCurveTo(p[i++],p[i++],p[i++],p[i++]);
      else if(c==='C')g.bezierCurveTo(p[i++],p[i++],p[i++],p[i++],p[i++],p[i++]);
      else if(c==='Z')g.closePath();
    }
    if(f){g.fillStyle=f;g.fill();}if(s){g.strokeStyle=s;g.lineWidth=l||1;g.stroke();}
  }
  function poly(g,p,f,s,l){var a=['M',p[0][0],p[0][1]];for(var i=1;i<p.length;i++)a.push('L',p[i][0],p[i][1]);a.push('Z');path(g,a,f,s,l);}
  function line(g,x,y,X,Y,s,l){path(g,['M',x,y,'L',X,Y],null,s,l);}
  function shadow(g,x,y,rx,ry,a){
    g.save();g.translate(x,y);g.scale(rx,ry);
    ell(g,0,0,1,1,rg(g,0,0,1,[[0,'rgba(8,5,4,'+(a||.65)+')'],[.65,'rgba(8,5,4,.28)'],[1,'rgba(8,5,4,0)']]));
    g.restore();
  }
  function block(g,x,y,w,h,pal,chip){
    var c=Math.min(w,h)*.13, k=chip||0;
    poly(g,[[x+c,y],[x+w-c*.5,y+k],[x+w,y+c],[x+w,y+h-c],[x+w-c,y+h],[x+c*.5,y+h],[x,y+h-c],[x,y+c]],lg(g,x,y,x+w*.55,y+h,[[0,pal[0]],[.55,pal[1]],[1,pal[2]]]),'#201914',.65);
    path(g,['M',x+c,y+.9,'L',x+w-c*.5,y+k+.8,'L',x+w-1,y+c],null,pal[0],.7);
  }
  var stone=['#8b7962','#5d5145','#3b342d'],dimstone=['#5b5149','#433b34','#2c2825'];
  function masonry(g,x,y,w,h,r,pal,row,wide){
    for(var j=0;j<Math.ceil(h/row);j++){
      var Y=y+j*row;
      for(var X=x-(j%2)*wide*.55;X<x+w;){
        var ww=wide*(.76+r()*.50);
        var left=Math.max(X,x),right=Math.min(X+ww,x+w),bottom=Math.min(Y+row,h+y);
        if(right-left>2&&bottom-Y>2)block(g,left+.5,Y+.5,right-left-1,bottom-Y-1,pal,r()*.9);
        X+=ww;
      }
    }
  }
  function arch(g,x,cy,r,base,thick,pal,inside){
    // Inner opening; radial masonry wedges, projecting jambs.
    g.beginPath();g.moveTo(x-r,base);g.lineTo(x-r,cy);g.arc(x,cy,r,Math.PI,TAU);g.lineTo(x+r,base);g.closePath();g.fillStyle=inside;g.fill();
    var R=r+thick,n=11;
    for(var i=0;i<n;i++){
      var a=Math.PI+i*Math.PI/n+.012,b=Math.PI+(i+1)*Math.PI/n-.012;
      var rr=i===5?R+2:R;
      poly(g,[[x+r*Math.cos(a),cy+r*Math.sin(a)],[x+rr*Math.cos(a),cy+rr*Math.sin(a)],[x+rr*Math.cos(b),cy+rr*Math.sin(b)],[x+r*Math.cos(b),cy+r*Math.sin(b)]],
        lg(g,x,cy-R,x,cy,[[0,pal[0]],[1,pal[1]]]),pal[2],.9);
    }
    for(var side=-1;side<=1;side+=2){
      var X=side<0?x-R:x+r;
      for(var y=cy;y<base;y+=13)block(g,X,y,thick,Math.min(12.4,base-y),pal,0);
    }
  }
  function flame(g,x,y,s){
    g.save();g.translate(x,y);g.scale(s,s);
    ell(g,0,-5,17,19,rg(g,0,-5,19,[[0,'rgba(245,162,65,.32)'],[.45,'rgba(212,106,29,.14)'],[1,'rgba(212,106,29,0)']]));
    path(g,['M',0,-13,'C',-1,-8,-6,-5,-3,0,'C',0,4,5,0,4,-4,'Q',3,-8,0,-13,'Z'],lg(g,0,-12,0,1,[[0,'#e9ad50'],[.62,'#ffda91'],[1,'#bd6c29']]));
    path(g,['M',0,-6,'Q',-3,-1,0,1,'Q',3,-1,0,-6,'Z'],'#fff0c6');g.restore();
  }

  function catHead(g,x,y,angle,flip,mode){
    g.save();g.translate(x,y);g.rotate(angle||0);if(flip)g.scale(-1,1);g.translate(0,62);
    var head=lg(g,-17,-83,17,-47,[[0,'#655044'],[.24,'#35302d'],[.55,'#171819'],[1,'#111213']]);
    // Head, triangular ears with softly rounded tips, separate inner ear.
    path(g,['M',-18,-62,'L',-22,-83,'Q',-22,-86,-19,-83,'L',-8,-74,
      'Q',0,-76,7,-74,'L',18,-84,'Q',20,-86,20,-82,'L',18,-62,
      'Q',21,-55,13,-49,'Q',0,-44,-12,-49,'Q',-21,-54,-18,-62,'Z'],head,'#141415',.8);
    poly(g,[[-19,-81],[-16,-66],[-10,-73]],'#74564b');
    poly(g,[[17,-81],[14,-66],[9,-72]],'#5b423a');
    path(g,['M',-21,-83,'L',-18,-63,'Q',-20,-56,-12,-51],null,'#9d7755',1.05);
    path(g,['M',9,-74,'L',19,-83],null,'#715640',.85);
    // Short highlights along the cheek, forehead and ear, sleek black fur.
    path(g,['M',-15,-64,'Q',-10,-68,-5,-66,'M',-13,-57,'Q',-15,-53,-10,-51,
      'M',-3,-73,'L',-1,-69,'M',3,-72,'L',4,-69],null,'#5a4c3e',.75);
    // Almond eyes, golden-green irises and narrow vertical pupils.
    function eye(ex,ey,flip){
      g.save();g.translate(ex,ey);g.scale(flip,1);
      path(g,['M',-6,0,'Q',-1,-4.5,6,-.6,'Q',1,3.8,-6,0,'Z'],'#a38c48','#0e1110',.65);
      ell(g,.3,-.15,2.5,2.6,rg(g,.3,-.15,2.6,[[0,'#6a7837'],[.65,'#a7ad59'],[1,'#bf9852']]));
      ell(g,.45,-.15,.85,2.35,'#111410');
      ell(g,-.7,-1.25,.8,.6,'#eee4bd');g.restore();
    }
    if(mode==='sleep'||mode==='lazy') {
      path(g,['M',-15,-62,'Q',-9,-58,-3,-62],null,'#8b7966',1);
    }else eye(-9,-62,1);
    if(mode==='sleep')path(g,['M',3,-62,'Q',9,-58,15,-62],null,'#8b7966',1);
    else eye(9,-62,-1);
    // Delicate muzzle, nose and whiskers, no cartoon smile.
    ell(g,-4,-54,5,3.2,'#292625');ell(g,4,-54,5,3.2,'#2d2926');
    poly(g,[[-2.7,-56.6],[2.7,-56.6],[0,-53.5]],'#97736d','#372724',.5);
    path(g,['M',0,-53.5,'L',0,-51.5,'Q',-2.6,-50,-5,-51,
      'M',0,-51.5,'Q',2.6,-50,5,-51],null,'#131414',.7);
    [-1,1].forEach(function(s){
      for(var j=0;j<3;j++){
        path(g,['M',s*5,-54+j*1.4,'Q',s*15,-58+j*3,s*(23+j),-56+j*4],null,'rgba(195,174,142,.66)',.48);
      }
    });

    g.restore();
  }
  function neck(g,x,y,angle,mitz){
    g.save();g.translate(x,y);g.rotate(angle||0);g.translate(0,43);
    // Collar wraps the neck. Round unlettered tag rests on the chest.
    path(g,['M',-13,-47,'Q',0,-43,13,-47,'L',12,-42,'Q',0,-38,-12,-42,'Z'],
      mitz?lg(g,-13,-47,13,-40,[[0,'#d46c4d'],[.5,'#a63328'],[1,'#64251e']]):
      lg(g,-13,-47,13,-40,[[0,'#edc27a'],[.5,'#bc8b36'],[1,'#775527']]),'#30221a',.65);
    ell(g,0,-41.4,1.7,2,null,'#d3ac68',.7);
    ell(g,0,-36.6,4.6,4.6,mitz?lg(g,-3,-40,4,-33,[[0,'#f0c976'],[1,'#a96e26']]):
      lg(g,-3,-40,4,-33,[[0,'#e36e4d'],[1,'#862b24']]),'#523627',.7);
    ell(g,-1.4,-38.2,1.2,.65,'rgba(255,220,164,.58)');

    g.restore();
  }

  // Same 42-unit head width as the Delve cat in every pose.
  function coat(g,x,y,X,Y){
    return lg(g,x,y,X,Y,[[0,'#584739'],[.16,'#302a27'],[.38,'#171819'],[.74,'#202020'],[1,'#111213']]);
  }
  function darkFur(g,x,y,X,Y){
    return lg(g,x,y,X,Y,[[0,'#3d322b'],[.42,'#242323'],[1,'#111213']]);
  }
  function toe(g,x,y){
    line(g,x-3,y-2,x-3,y,'#514238',.6);
    line(g,x+1,y-2,x+1,y,'#514238',.6);
  }

  // Mitz on watch: low shoulders, raised rear and braced forepaws.
  function pounce(g,x,y){
    g.save();g.translate(x,y);
    shadow(g,4,3,66,9,.8);
    path(g,['M',-32,-38,'C',-49,-44,-53,-65,-71,-62,
      'C',-82,-61,-90,-46,-92,-39,'Q',-96,-32,-91,-30,
      'Q',-87,-28,-84,-38,'C',-77,-57,-64,-55,-58,-43,
      'Q',-49,-28,-34,-29,'Z'],darkFur(g,-82,-60,-30,-28),'#121314',.8);
    path(g,['M',-87,-42,'Q',-79,-62,-66,-58,'Q',-50,-51,-45,-39],null,'#8e6a4d',1);
    path(g,['M',-33,-35,'Q',-22,-32,-27,-16,'L',-38,-5,'Q',-29,-4,-31,0,
      'L',-49,0,'Q',-54,-3,-47,-11,'L',-42,-31,'Z'],darkFur(g,-50,-35,-29,0),'#131415',.8);
    path(g,['M',-44,-36,'C',-46,-58,-27,-61,-9,-51,
      'C',5,-44,16,-31,34,-27,'Q',50,-26,46,-15,
      'Q',42,-7,26,-7,'C',7,-9,-4,-16,-19,-15,
      'Q',-35,-12,-44,-25,'Z'],coat(g,-37,-58,31,-10),'#111213',1);
    path(g,['M',-43,-38,'C',-44,-57,-25,-58,-10,-50,'Q',7,-42,20,-33],null,'#987250',1.4);
    path(g,['M',-34,-48,'C',-17,-51,-8,-33,-18,-21,
      'Q',-29,-13,-37,-8,'L',-27,-5,'Q',-23,-2,-28,1,
      'L',-49,1,'Q',-54,-2,-49,-10,'Q',-44,-20,-46,-29,
      'Q',-47,-41,-34,-48,'Z'],coat(g,-43,-48,-20,-3),'#111213',.8);
    path(g,['M',-39,-45,'Q',-27,-48,-20,-38],null,'#625044',1);
    path(g,['M',28,-23,'Q',35,-17,38,-9,'L',57,-5,
      'Q',67,-5,66,0,'L',37,1,'Q',31,1,28,-5,'L',19,-16,'Z'],
      darkFur(g,22,-24,55,1),'#111213',.8);
    path(g,['M',14,-25,'Q',25,-20,26,-10,'L',42,-5,
      'Q',53,-4,53,1,'L',29,2,'Q',20,2,18,-6,'L',8,-17,'Z'],
      coat(g,14,-25,44,1),'#111213',.8);
    path(g,['M',18,-22,'Q',24,-18,25,-10,'L',40,-6],null,'#605043',1);
    toe(g,-38,1);toe(g,45,2);toe(g,59,1);
    neck(g,43,-16,-.12,true);
    catHead(g,46,-36,.10,false,'alert');
    g.restore();
  }

  // Mitz off watch: curled oval, closed eyes, tail tucked over nose.
  function asleep(g,x,y){
    g.save();g.translate(x,y);
    shadow(g,0,1,65,10,.8);
    path(g,['M',-54,-17,'C',-64,-39,-42,-55,-14,-52,
      'C',18,-55,47,-39,54,-19,'Q',59,-3,40,1,
      'L',-32,1,'Q',-51,-1,-54,-17,'Z'],coat(g,-49,-46,42,0),'#101112',1);
    path(g,['M',-53,-22,'Q',-55,-47,-22,-51,'Q',-1,-55,15,-47],null,'#94704f',1.5);
    path(g,['M',-35,-39,'C',-58,-30,-49,-4,-28,-5,
      'Q',-5,-4,-3,-20,'Q',-8,-36,-35,-39,'Z'],
      darkFur(g,-44,-38,-7,-5),'#151516',.7);
    path(g,['M',-7,-24,'Q',12,-29,21,-15,'Q',26,-8,21,-5,
      'L',-4,-4,'Q',-15,-8,-7,-24,'Z'],coat(g,-5,-26,20,-3),'#151516',.7);
    toe(g,14,-4);
    neck(g,22,-12,.49,true);
    catHead(g,31,-28,.49,false,'sleep');
    path(g,['M',-48,-12,'C',-57,4,-24,9,0,4,
      'C',20,2,43,-4,45,-15,'Q',47,-23,36,-25,
      'Q',24,-26,22,-20,'Q',21,-15,28,-17,'Q',36,-21,36,-15,'C',29,-7,7,-5,-10,-5,
      'Q',-34,-5,-39,-15,'Z'],darkFur(g,-44,-12,38,3),'#131415',.9);
    path(g,['M',-47,-10,'Q',-33,5,-3,1,'Q',34,-3,41,-17],null,'#806249',1.1);
    g.restore();
  }

  // Simz off watch: long relaxed body, one eye open, one hanging paw.
  function laze(g,x,y){
    g.save();g.translate(x,y);
    shadow(g,0,2,68,7,.78);
    path(g,['M',-40,-17,'C',-61,-18,-76,-9,-69,3,
      'Q',-63,13,-51,9,'Q',-46,5,-51,2,'Q',-62,6,-61,-1,
      'Q',-58,-9,-40,-7,'Z'],darkFur(g,-70,-18,-40,8),'#111213',.8);
    path(g,['M',-65,-8,'Q',-73,5,-58,7],null,'#7c6047',1);
    path(g,['M',-47,-16,'C',-53,-36,-29,-43,-9,-39,
      'Q',17,-42,39,-31,'Q',51,-25,48,-11,'Q',45,0,30,1,
      'L',-37,1,'Q',-51,-1,-47,-16,'Z'],coat(g,-48,-43,41,0),'#101112',1);
    path(g,['M',-46,-23,'Q',-34,-42,-10,-39,'Q',15,-43,31,-34],null,'#97714e',1.3);
    path(g,['M',-34,-31,'Q',-13,-35,-10,-18,'Q',-10,-3,-30,-3,
      'L',-45,-3,'Q',-49,-7,-40,-9,'Q',-48,-25,-34,-31,'Z'],
      darkFur(g,-37,-32,-11,-4),'#151516',.7);
    path(g,['M',15,-21,'Q',34,-21,39,-8,'L',52,-5,
      'Q',63,-5,61,1,'L',33,1,'Q',27,0,22,-7,'Z'],darkFur(g,17,-23,53,1),'#111213',.8);
    path(g,['M',25,-23,'Q',35,-20,34,-10,'L',39,8,
      'Q',42,16,34,17,'Q',27,16,27,8,'L',22,-5,'Q',19,-14,25,-23,'Z'],
      coat(g,23,-21,39,17),'#111213',.8);
    toe(g,34,16);toe(g,55,1);
    neck(g,45,-22,-.25,false);
    catHead(g,42,-41,-.25,true,'lazy');
    g.restore();
  }

  // Simz on watch: upright original seated silhouette, one foreleg
  // extended horizontally to the miniature. The other bears weight.
  function swat(g,x,y){
    g.save();g.translate(x,y);
    shadow(g,3,1,35,7,.78);
    path(g,['M',16,-18,'C',34,-17,37,-4,26,2,'C',14,10,-6,7,-14,3,
      'Q',-20,0,-16,-4,'C',-11,-8,-5,-1,6,-2,'Q',24,0,23,-8,'Q',22,-13,16,-12,'Z'],
      lg(g,0,-17,18,8,[[0,'#4c3e32'],[.45,'#211e1d'],[1,'#111213']]),'#151415',.8);
    path(g,['M',21,-15,'Q',34,-5,25,1,'Q',13,6,1,3],null,'#645040',1.05);
    path(g,['M',-11,-55,'C',-19,-43,-18,-29,-20,-18,'Q',-29,-4,-18,0,
      'L',13,0,'Q',27,-4,23,-17,'C',20,-31,15,-40,11,-52,
      'Q',2,-62,-11,-55,'Z'],coat(g,-19,-62,23,-3),'#101112',1.1);
    path(g,['M',-11,-51,'Q',-18,-38,-18,-25,'Q',-27,-8,-20,-4],null,'#77604b',1.35);
    path(g,['M',8,-29,'Q',25,-26,21,-11,'Q',17,-1,7,-3,'L',-1,-9,
      'Q',-1,-23,8,-29,'Z'],darkFur(g,0,-27,24,-5));
    path(g,['M',-12,-37,'Q',-7,-31,-8,-17,'L',-7,-6,'Q',-3,-2,-6,1,
      'L',-17,1,'Q',-20,-1,-16,-6,'L',-17,-24,'Q',-17,-34,-12,-37,'Z'],
      darkFur(g,-17,-36,-5,0),'#151516',.6);
    toe(g,-12,1);
    // Shoulder and the reaching limb: paw is just beside the figure's back.
    path(g,['M',7,-43,'Q',17,-45,24,-35,'Q',35,-29,44,-32,
      'Q',51,-36,57,-31,'Q',60,-26,54,-23,'Q',42,-18,31,-23,
      'L',17,-28,'Q',8,-24,4,-32,'Z'],coat(g,9,-43,53,-21),'#111213',.85);
    path(g,['M',14,-40,'Q',23,-38,30,-31,'Q',41,-26,52,-31],null,'#887054',1);
    line(g,52,-29,57,-28,'#5a4a3b',.6);line(g,51,-25,55,-24,'#5a4a3b',.6);
    neck(g,0,-43,0,false);
    catHead(g,0,-62,0,false,'alert');
    g.restore();
  }

  // Plain grey tabletop sculpt. Not a recognisable game character.
  // Both feet stand on a round plinth, right beside the ledge edge.
  function mini(g,x,y,tilt){
    shadow(g,x+2,y,13,4,.62);
    g.save();g.translate(x,y);g.rotate(tilt||0);
    ell(g,0,-1,11,3.8,'#303235','#1e2021',.8);
    ell(g,0,-3,11,3.6,lg(g,-10,-5,10,0,[[0,'#777a77'],[1,'#464948']]),'#454746',.6);
    path(g,['M',-6,-17,'L',-5,-6,'L',-1,-5,'L',0,-13,'L',2,-5,'L',6,-5,
      'L',5,-17,'Z'],lg(g,-6,-17,6,-5,[[0,'#a1a29b'],[1,'#505450']]),'#454844',.65);
    path(g,['M',-5,-28,'Q',-9,-26,-10,-18,'L',-7,-16,'L',-4,-22,
      'L',-5,-17,'L',5,-17,'L',4,-22,'L',7,-16,'L',10,-18,'Q',9,-26,5,-28,'Z'],
      lg(g,-7,-28,7,-17,[[0,'#c0beb1'],[.5,'#8d9087'],[1,'#535750']]),'#50544f',.7);
    ell(g,0,-31,4.6,5.5,lg(g,-4,-35,4,-27,[[0,'#b7b8ac'],[1,'#676d65']]),'#52564f',.7);
    g.restore();
  }

  // Room remains EXACTLY the same in both watch states. Single hearth
  // at the left, stone surround, aged boards, cushioned rug, low oak ledge.
  function room(g,o,half){
    var r=o.rnd;
    rect(g,-half,0,2*half,200,lg(g,0,0,0,200,[[0,'#30241e'],[.60,'#473126'],[1,'#2c1e17']]));
    masonry(g,-half,0,half*2,119,r,dimstone,17,36);
    // Oak panelling below the stone.
    for(var x=-half;x<half;x+=24){
      rect(g,x,110,23,35,lg(g,x,110,x+23,145,[[0,'#6d4c31'],[.44,'#503522'],[1,'#38271d']]));
      line(g,x+3,115,x+5,141,'rgba(157,111,65,.18)',.7);
      line(g,x+21,113,x+21,144,'#34231a',.8);
    }
    rect(g,-half,106,half*2,7,'#6e4d34');rect(g,-half,111,half*2,2,'#38271e');
    // Floor perspective, long warm boards.
    rect(g,-half,145,half*2,55,lg(g,0,145,0,200,[[0,'#67472f'],[1,'#3a291f']]));
    for(var j=-12;j<=12;j++)line(g,j*22,145,j*42,200,'#32231a',1);
    [153,164,179,198].forEach(function(y){line(g,-half,y,half,y,'rgba(39,26,19,.52)',1);});
    // Hearth placed away from the cats, but light reaches both.
    var hx=-half*.76;
    arch(g,hx,64,34,146,10,stone,lg(g,hx,35,hx,146,[[0,'#201915'],[.75,'#3b2319'],[1,'#694023']]));
    block(g,hx-51,139,102,10,stone,0);
    for(var j=0;j<4;j++){
      var X=hx-22+j*14;
      poly(g,[[X-5,138],[X+8,118],[X+13,122],[X,142]],'#4a3020','#271c16',1);
      ell(g,X+8,120,3,3,'#97623b','#3c291e',.65);
    }
    ell(g,hx,128,45,35,rg(g,hx,128,45,[[0,'rgba(234,132,44,.34)'],[1,'rgba(234,132,44,0)']]));
    flame(g,hx-11,136,1.4);flame(g,hx+4,133,1.9);flame(g,hx+17,136,1.2);
    // Side window/ledge panel: dark panes, no heraldic or religious marks.
    var wx=70;
    rect(g,wx-73,12,146,74,'#3b2a20');
    rect(g,wx-65,19,130,61,lg(g,0,19,0,80,[[0,'#26313a'],[1,'#3b4141']]));
    [wx-44,wx+44].forEach(function(X){rect(g,X,19,3,61,'#62472e');});
    rect(g,wx-73,12,146,6,'#886344');rect(g,wx-73,80,146,6,'#63462e');
    // Main ledge spans both of Simz's poses, with a distinct right edge.
    shadow(g,81,107,83,9,.65);
    poly(g,[[-10,92],[146,92],[153,101],[-18,101]],'#9d7750','#523923',.85);
    rect(g,-18,101,171,9,lg(g,0,101,0,110,[[0,'#755033'],[1,'#462f21']]));
    line(g,-16,102,151,102,'#b98e5d',1);
    [-1,125].forEach(function(X){
      poly(g,[[X-6,110],[X+7,110],[X-6,135]],'#6b4b31','#3c291e',.8);
    });
    // Worn burgundy rug and a broad padded cushion for Mitz.
    shadow(g,-54,181,105,17,.5);
    poly(g,[[-153,160],[-6,155],[25,190],[-162,195]],lg(g,-150,160,20,195,[[0,'#805044'],[1,'#492d29']]),'#3c2520',1);
    poly(g,[[-145,164],[-10,160],[16,186],[-154,191]],null,'#a08059',1.2);
    for(var j=0;j<16;j++)line(g,-150+j*10,193,-151+j*10,196,'#866b4d',.65);
    shadow(g,-59,175,85,13,.65);
    path(g,['M',-145,166,'Q',-147,153,-130,151,'Q',-57,142,15,154,
      'Q',30,160,21,173,'Q',-55,184,-138,177,'Z'],
      lg(g,-135,148,14,178,[[0,'#98654a'],[.4,'#724731'],[1,'#4b3026']]),'#432b20',1.1);
    path(g,['M',-139,166,'Q',-65,175,16,166],null,'#b08a62',1);
    path(g,['M',-132,155,'Q',-58,147,12,157],null,'#bc936c',.8);
    // One plain object in the distant right bay, not another focal point.
    if(half>170){
      block(g,half-29,143,22,39,dimstone,0);
      ell(g,half-18,142,11,3,'#67513a');
    }
    // Warm pool over room BEFORE cats. Preserve their actual black.
    rect(g,-half,0,2*half,200,rg(g,hx,125,half*1.25,[[0,'rgba(230,152,70,.13)'],[.48,'rgba(202,123,51,.06)'],[1,'rgba(202,123,51,0)']]));
  }
  function corner(g,o){
    if(!(o.W>0&&o.H>0))return;
    g.save();
    try{
      g.globalAlpha=1;g.globalCompositeOperation='source-over';g.lineCap='round';g.lineJoin='round';
      g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
      var s=o.H/200,half=o.W/(2*s);
      g.translate(o.W/2,0);g.scale(s,s);
      g.beginPath();g.rect(-half,0,half*2,200);g.clip();
      room(g,o,half);
      // Both cats are inside the middle 80% at the narrowest test ratio.
      // Ledge is fixed in both pictures. On Mitz watch the mini is safely
      // at the far right, not under Simz's resting paw.
      if(o.watch==='simz'){
        asleep(g,-66,165);
        mini(g,140,100,.035);
        swat(g,74,99);
      }else{
        pounce(g,-55,165);
        mini(g,140,100,0);
        laze(g,70,99);
      }
      // Firelight: what's near the hearth warms and lifts, the far side sinks a little. Black stays black, so the cats do too.
      g.globalCompositeOperation='multiply';
      rect(g,-half,0,half*2,200,rg(g,-150,125,400,[[0,'#fff0da'],[.3,'#f0d2b0'],[.7,'#e6d0bd'],[1,'#c9b4a4']]));
      g.globalCompositeOperation='overlay';
      rect(g,-half,0,half*2,200,rg(g,-150,125,235,[[0,'rgba(255,190,110,.52)'],[.35,'rgba(255,166,86,.27)'],[1,'rgba(255,130,50,0)']]));
      g.globalCompositeOperation='source-over';
      // Mild vignette into the existing dark-brown panel. Keep eyes,
      // collars, tails and the miniature readable, including on phones.
      rect(g,-half,0,half*2,200,lg(g,-half,0,half,0,[[0,'#2c1e17'],[.06,'rgba(44,30,23,.40)'],[.16,'rgba(44,30,23,0)'],[.84,'rgba(44,30,23,0)'],[.94,'rgba(44,30,23,.40)'],[1,'#2c1e17']]));
      rect(g,-half,0,half*2,200,lg(g,0,0,0,200,[[0,'rgba(44,30,23,.30)'],[.12,'rgba(44,30,23,0)'],[.92,'rgba(44,30,23,0)'],[1,'#2c1e17']]));
    }finally{g.restore();}
  }
  return {corner:corner};
}());

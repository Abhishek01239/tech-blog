/* Nexivo 3D: a dependency-free wireframe scene for the homepage hero
   (geodesic sphere + orbiting rings + particle shell) and a 3D tilt on featured cards.
   Pauses when off-screen; draws one still frame if the visitor prefers reduced motion. */
(function(){
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero scene ---------- */
  var host=document.querySelector('[data-hero-3d]');
  if(host){
    var cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');host.prepend(cv);
    var ctx=cv.getContext('2d'),W=0,H=0,DPR=Math.min(window.devicePixelRatio||1,2);
    function size(){var r=host.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);}
    size();addEventListener('resize',size);

    // geodesic sphere: subdivided icosahedron
    var t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]];
    var F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    function norm(v){var l=Math.hypot(v[0],v[1],v[2]);return[v[0]/l,v[1]/l,v[2]/l];}
    V=V.map(norm);
    var cache={};
    function mid(a,b){var k=a<b?a+'_'+b:b+'_'+a;if(cache[k]!=null)return cache[k];var p=V[a],q=V[b];V.push(norm([(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2]));return cache[k]=V.length-1;}
    var F2=[];F.forEach(function(f){var a=mid(f[0],f[1]),b=mid(f[1],f[2]),c=mid(f[2],f[0]);F2.push([f[0],a,c],[f[1],b,a],[f[2],c,b],[a,b,c]);});
    var E={},edges=[];F2.forEach(function(f){for(var i=0;i<3;i++){var a=f[i],b=f[(i+1)%3],k=a<b?a+'_'+b:b+'_'+a;if(!E[k]){E[k]=1;edges.push([a,b]);}}});

    // rings and particle shell
    function ring(n,r,tiltX,tiltZ){var pts=[];for(var i=0;i<n;i++){var a=i/n*Math.PI*2,x=Math.cos(a)*r,y=0,z=Math.sin(a)*r;
      var y1=y*Math.cos(tiltX)-z*Math.sin(tiltX),z1=y*Math.sin(tiltX)+z*Math.cos(tiltX);
      var x2=x*Math.cos(tiltZ)-y1*Math.sin(tiltZ),y2=x*Math.sin(tiltZ)+y1*Math.cos(tiltZ);pts.push([x2,y2,z1]);}return pts;}
    var rings=[ring(120,1.55,1.15,.35),ring(120,1.8,1.35,-.5)];
    var dust=[];for(var i=0;i<260;i++){var u=Math.random()*2-1,th=Math.random()*Math.PI*2,r=2+Math.random()*0.9,s=Math.sqrt(1-u*u);dust.push([s*Math.cos(th)*r,u*r,s*Math.sin(th)*r]);}

    var rx=-.35,ry=0,vx=0,vy=.0045,tx=0,ty=0,drag=null,visible=true,last=0;
    function rot(p,ax,ay){var x=p[0],y=p[1],z=p[2],cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax);
      var x1=x*cy+z*sy,z1=-x*sy+z*cy,y1=y*cx-z1*sx,z2=y*sx+z1*cx;return[x1,y1,z2];}
    function proj(p,R){var d=4.2,s=d/(d-p[2]);return[W/2+p[0]*R*s,H/2+p[1]*R*s,s,p[2]];}

    function frame(time){
      var dt=Math.min(50,time-last||16)/16;last=time;
      if(!drag){ry+=vy*dt+tx*0.02;rx+=( -.35+ty*.4 - rx)*.04;vy+=(.0045-vy)*.02;}
      ctx.clearRect(0,0,W,H);
      var R=Math.min(W,H)*0.25,ax=rx,ay=ry,pulse=1+Math.sin(time*.0012)*.03;
      var P=V.map(function(v){return proj(rot([v[0]*pulse,v[1]*pulse,v[2]*pulse],ax,ay),R);});
      ctx.lineWidth=1;
      for(var i=0;i<edges.length;i++){var a=P[edges[i][0]],b=P[edges[i][1]],z=(a[3]+b[3])/2,al=.08+.5*((z+1)/2);
        ctx.strokeStyle='rgba(255,255,255,'+al.toFixed(3)+')';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
      for(i=0;i<P.length;i++){var p=P[i];if(p[3]>.2){ctx.fillStyle='rgba(255,255,255,'+(.35+.6*p[3]).toFixed(3)+')';ctx.fillRect(p[0]-1,p[1]-1,2,2);}}
      rings.forEach(function(rg,k){var spin=time*(k?-.00025:.00035);ctx.beginPath();
        for(var j=0;j<=rg.length;j++){var q=proj(rot(rot(rg[j%rg.length],0,spin),ax*.6,ay*.6),R);j?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}
        ctx.strokeStyle='rgba(255,255,255,'+(k?.18:.28)+')';ctx.stroke();
        var m=rg[Math.floor((time*(k?.02:.03))%rg.length)],q=proj(rot(rot(m,0,spin),ax*.6,ay*.6),R);
        ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(q[0],q[1],2.6*q[2],0,7);ctx.fill();});
      for(i=0;i<dust.length;i++){var d=proj(rot(dust[i],ax*.3,ay*.3+time*.00005),R),al2=.1+.45*((d[3]+3)/6);
        ctx.fillStyle='rgba(255,255,255,'+al2.toFixed(3)+')';ctx.fillRect(d[0],d[1],1.2*d[2],1.2*d[2]);}
      if(visible&&!reduce)requestAnimationFrame(frame);
    }
    host.addEventListener('pointermove',function(e){var r=host.getBoundingClientRect();tx=(e.clientX-r.left)/r.width-.5;ty=(e.clientY-r.top)/r.height-.5;
      if(drag){vy=(e.clientX-drag.x)*.0006;ry+=(e.clientX-drag.x)*.008;rx+=(e.clientY-drag.y)*.008;drag={x:e.clientX,y:e.clientY};}});
    host.addEventListener('pointerleave',function(){tx=ty=0;drag=null;});
    host.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY};cv.style.cursor='grabbing';});
    addEventListener('pointerup',function(){drag=null;cv.style.cursor='';});
    if('IntersectionObserver' in window){new IntersectionObserver(function(es){var was=visible;visible=es[0].isIntersecting;if(visible&&!was&&!reduce)requestAnimationFrame(frame);}).observe(host);}
    requestAnimationFrame(frame);
  }

  /* ---------- 3D tilt on featured cards ---------- */
  if(!reduce&&matchMedia('(hover: hover) and (pointer: fine)').matches){
    document.querySelectorAll('.featured-card').forEach(function(c){
      c.classList.add('tilt');
      c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
        c.style.transform='rotateY('+(x*10).toFixed(2)+'deg) rotateX('+(-y*10).toFixed(2)+'deg) translateY(-4px)';});
      c.addEventListener('pointerleave',function(){c.style.transform='';});
    });
  }
})();

const $=id=>document.getElementById(id), v=$("v"), say=t=>$("msg").textContent=t;
const db=SUPABASE_URL&&window.supabase?supabase.createClient(SUPABASE_URL,SUPABASE_KEY):null;
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>
  document.querySelectorAll("section").forEach(s=>s.classList.toggle("on",s.id===b.dataset.t)));

// Kamera + jejak jari
$("cam").onclick=async()=>{
  $("cam").disabled=true;
  try{
    v.srcObject=await navigator.mediaDevices.getUserMedia({video:true}); await v.play(); say("Kamera aktif. Memuatkan jejak jari…");
    const m="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
    const {FilesetResolver,HandLandmarker}=await import(m+"/vision_bundle.mjs");
    const hl=await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(m+"/wasm"),{runningMode:"VIDEO",numHands:1,
      baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"}});
    say("Jari sedia.");
    let target,since=0;
    (function loop(){
      const p=hl.detectForVideo(v,performance.now()).landmarks[0]?.[8], d=$("dot"), r=v.getBoundingClientRect();
      d.style.display=p?"block":"none"; let el=null;
      if(p){
        // jari digerakkan atas seluruh skrin supaya butang boleh dicapai
        const clamp=n=>Math.min(1,Math.max(0,(n-.2)/.6));
        const x=clamp(1-p.x)*innerWidth, y=clamp(p.y)*innerHeight;
        d.style.left=x+"px"; d.style.top=y+"px";
        el=document.elementFromPoint(x,y)?.closest("button");
      }
      if(el!==target){target=el;since=performance.now();}
      else if(el&&since&&performance.now()-since>600){since=0;el.click();}
      requestAnimationFrame(loop);
    })();
  }catch(e){say("Kamera atau jejak jari gagal: "+e.message+". Anda masih boleh tekan butang.");$("cam").disabled=false;}
};

// Pengimbas (anggaran mudah)
function classify(src,w,h){
  const c=$("c"),W=240,H=Math.round(240*h/w);c.width=W;c.height=H;
  const g=c.getContext("2d");g.drawImage(src,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data,L=[];let sum=0;
  for(let i=0;i<d.length;i+=4){const l=.3*d[i]+.6*d[i+1]+.1*d[i+2];L.push(l);sum+=l;}
  const t=sum/L.length*.65,P=[];L.forEach((l,i)=>{if(l<t)P.push([i%W,i/W|0]);});
  if(P.length<60||P.length>L.length*.35)return null;
  const n=P.length,mx=P.reduce((s,p)=>s+p[0],0)/n,my=P.reduce((s,p)=>s+p[1],0)/n;
  let a=0,b=0,cc=0;P.forEach(([x,y])=>{a+=(x-mx)**2;b+=(x-mx)*(y-my);cc+=(y-my)**2;});
  const th=Math.atan2(2*b,a-cc)/2,co=Math.cos(th),si=Math.sin(th);
  const R=P.map(([x,y])=>[(x-mx)*co+(y-my)*si,(y-my)*co-(x-mx)*si]);
  let lo=1e9,hi=-1e9,vl=1e9,vh=-1e9;R.forEach(([u,q])=>{lo=Math.min(lo,u);hi=Math.max(hi,u);vl=Math.min(vl,q);vh=Math.max(vh,q);});
  const len=hi-lo,amp=vh-vl;
  if(amp/len>.6)return "Lingkaran";
  const bins=[...Array(40)].map(()=>[]);R.forEach(([u,q])=>bins[Math.min(39,(u-lo)/len*40|0)].push(q));
  let gaps=0;bins.forEach((x,i)=>{if(!x.length&&bins[i-1]?.length)gaps++;});
  if(gaps>=3)return "Putus-putus";
  const y=bins.filter(x=>x.length).map(x=>x.reduce((s,q)=>s+q,0)/x.length);
  const thick=n/len;
  if(Math.max(...y)-Math.min(...y)<len*.08)return thick>9?"Tebal":thick<4?"Nipis":"Lurus";
  let turns=0,dir=0,ref=y[0];
  y.forEach(q=>{const k=q-ref;if(Math.abs(k)>len*.03){const s=Math.sign(k);if(dir&&s!==dir)turns++;dir=s;ref=q;}else if(dir*k>0)ref=q;});
  if(turns<2)return "Lengkung";
  const s=y.slice(1).map((q,i)=>Math.abs(q-y[i])),av=s.reduce((p,q)=>p+q)/s.length;
  const sd=Math.sqrt(s.reduce((p,q)=>p+(q-av)**2,0)/s.length);
  return sd/av<.45?"Zigzag":"Beralun";
}
const show=r=>$("res").textContent=r?"Anggaran: garisan "+r.toLowerCase():"Tidak dapat dikesan. Cuba kertas lebih terang.";
$("scan").onclick=()=>v.videoWidth?show(classify(v,v.videoWidth,v.videoHeight)):say("Hidupkan kamera dahulu.");
$("file").onchange=e=>{const f=e.target.files[0];if(!f)return;const i=new Image;i.onload=()=>show(classify(i,i.width,i.height));i.src=URL.createObjectURL(f);};

// Permainan
const path=(d,x="")=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="5" ${x}/>`;
const G={Lurus:path("M20 50H280"),Lengkung:path("M20 80Q150 -20 280 80"),Beralun:path("M20 50q32-50 65 0t65 0t65 0t65 0"),
 Zigzag:path("M20 70l40-40 40 40 40-40 40 40 40-40 40 40"),"Putus-putus":path("M20 50H280",'stroke-dasharray="20 14"'),
 Lingkaran:path("M150 50a5 5 0 0 1 10 0a10 10 0 0 1-20 0a15 15 0 0 1 30 0a20 20 0 0 1-40 0a25 25 0 0 1 50 0a30 30 0 0 1-60 0"),
 Tebal:path("M20 50H280",'style="stroke-width:20"'),Nipis:path("M20 50H280",'style="stroke-width:1"')};
const mix=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
let list,i,score,combo,who,busy;
$("start").onclick=()=>{
  const nama=$("nama").value.trim(),kelas=$("kelas").value.trim();
  if(!nama||!kelas)return $("stat").textContent="Isi nama dan kelas dahulu.";
  who={nama,kelas};list=mix(Object.keys(G));i=score=combo=0;next();
};
async function next(){
  busy=false;$("opts").replaceChildren();
  if(i>=list.length){
    $("q").innerHTML="";let m="Skor akhir "+score+". ";
    if(db){const {error}=await db.from("skor").insert({...who,skor:score});m+=error?"Skor gagal disimpan: "+error.message:"Skor disimpan.";}
    else m+="Supabase belum disambung.";
    return $("stat").textContent=m;
  }
  const ans=list[i];$("q").innerHTML=G[ans];$("stat").textContent=`Soalan ${i+1}/8, skor ${score}, combo ${combo}`;
  mix([ans,...mix(list.filter(x=>x!==ans)).slice(0,3)]).forEach(o=>{
    const b=document.createElement("button");b.textContent=o;
    b.onclick=()=>{if(busy)return;busy=true;const ok=o===ans;combo=ok?combo+1:0;if(ok)score+=10+2*(combo-1);
      $("stat").textContent=ok?"Betul!":"Jawapannya "+ans;i++;setTimeout(next,1200);};
    $("opts").append(b);
  });
}

// Guru
$("login").onclick=async()=>{
  if(!db)return say("Isi config.js dahulu.");
  const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("pw").value});
  if(error)return say(error.message);
  const r=await db.from("skor").select("nama,kelas,skor").order("skor",{ascending:false}).limit(100);
  if(r.error)return say(r.error.message);
  const t=$("tbl");t.replaceChildren();
  [{nama:"Nama",kelas:"Kelas",skor:"Skor"},...r.data].forEach(x=>{const tr=t.insertRow();[x.nama,x.kelas,x.skor].forEach(c=>tr.insertCell().textContent=c);});
  say(r.data.length?"Skor dipaparkan.":"Tiada skor, atau akaun ini belum didaftarkan sebagai guru.");
};

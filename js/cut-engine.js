/* Yevro sheet planner: conservative rectangular guillotine nesting, dimensions in mm. */
(function(root){
"use strict";
const EPS=1e-7;
function parseSize(s){
 s=String(s).trim(); if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return Number(s);
 const m=s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
 return m&&Number(m[3])>0?Number(m[1]||0)+Number(m[2])/Number(m[3]):NaN;
}
function optimize(stock,parts,options={}){
 const k=options.kerf??0,t=options.trim??0,rotate=!!options.rotate;
 const W=stock.w-2*t,L=stock.l-2*t;
 if (![W,L,k,t].every(Number.isFinite)||W<0.01||L<0.01||stock.w>100000||stock.l>100000||k<0||t<0||k>100000||t>50000) throw Error("Check sheet size, trim and blade width.");
 const all=[];for(const p of parts){
 if(!Number.isFinite(p.w)||!Number.isFinite(p.l)||p.w<0.01||p.l<0.01||p.w>100000||p.l>100000||!Number.isInteger(p.qty)||p.qty<1||p.qty>500)throw Error("Enter valid positive dimensions and whole quantities.");
 if(all.length+p.qty>500)throw Error("Plan up to 500 pieces at a time.");
 for(let i=0;i<p.qty;i++)all.push({...p,idx:i});
 }
 if(!all.length)throw Error("Add at least one piece.");
 function orientations(p){return rotate&&Math.abs(p.w-p.l)>EPS?[[p.w,p.l,false],[p.l,p.w,true]]:[[p.w,p.l,false]]}
 function fits(a,b){const d=b-a;return d>=-EPS&&(d<=EPS||d>=k-EPS)}
 function can(p,r){return orientations(p).some(([w,l])=>fits(w,r.w)&&fits(l,r.l))}
 const impossible=all.filter(p=>!can(p,{w:W,l:L}));
 if(impossible.length)return {stock,impossible:[...new Set(impossible.map(p=>p.id))]};
 const pieceArea=all.reduce((s,p)=>s+p.w*p.l,0);
 function solve(order,split){
 const sheets=[];
 for(const p of [...all].sort(order)){
 let best=null;function inspect(s,si){s.free.forEach((r,ri)=>{for(const [w,l,turned] of orientations(p)){
 if(!fits(w,r.w)||!fits(l,r.l))continue;
 const score=r.w*r.l-w*l;
 if(!best||score<best.score-EPS)best={si,ri,r,w,l,turned,score};
 }})}
 sheets.forEach(inspect);
 if(!best){sheets.push({free:[{x:t,y:t,w:W,l:L}],pieces:[]});inspect(sheets[sheets.length-1],sheets.length-1)}
 const {si,ri,r,w,l,turned}=best,s=sheets[si];
 s.free.splice(ri,1);s.pieces.push({x:r.x,y:r.y,w,l,id:p.id,turned});
 const rw=r.w-w-k,rl=r.l-l-k;
 function add(x,y,w,l){if(w>EPS&&l>EPS)s.free.push({x,y,w,l})}
 if(split===0){add(r.x+w+k,r.y,rw,r.l);add(r.x,r.y+l+k,w,rl)}
 else{add(r.x,r.y+l+k,r.w,rl);add(r.x+w+k,r.y,rw,l)}
 }
 return sheets;
 }
 const orders=[(a,b)=>b.w*b.l-a.w*a.l,(a,b)=>Math.max(b.w,b.l)-Math.max(a.w,a.l),(a,b)=>b.l-a.l,(a,b)=>b.w-a.w];
 let sheets=null;
 for(const order of orders)for(const split of [0,1]){const s=solve(order,split);if(!sheets||s.length<sheets.length)sheets=s}
 const area=sheets.length*stock.w*stock.l;
 return {stock,sheets,pieceArea,area,unused:area-pieceArea,utilization:pieceArea/area,trim:t,kerf:k};
}
root.YevroCut={parseSize,optimize};
})(typeof globalThis!=="undefined"?globalThis:window);

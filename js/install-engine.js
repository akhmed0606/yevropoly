/* Quantity estimator only. No structural or installation design assumptions. All lengths in metres. */
(function(root){
"use strict";
const EPS=1e-9;
const ceil=n=>Math.ceil(n-EPS);
function positive(n,label){if(!Number.isFinite(n)||n<=0||n>100000)throw Error("Enter a valid "+label+".");return n}
function whole(n,label,max){if(!Number.isInteger(n)||n<1||n>max)throw Error("Enter a whole "+label+" from 1 to "+max+".");return n}
function estimate(zones,opts={}){
 if(!Array.isArray(zones)||!zones.length||zones.length>20)throw Error("Add between 1 and 20 surfaces.");
 const reserve=opts.reserve??0;if(!Number.isFinite(reserve)||reserve<0||reserve>50)throw Error("Reserve allowance must be from 0 to 50%.");
 const endCaps=opts.endCaps??2;if(![0,1,2].includes(endCaps))throw Error("Choose the number of capped ends.");
 if(!["h","snap","other"].includes(opts.connector??"h"))throw Error("Choose a joining system.");
 const details=zones.map((z,i)=>{
  const width=positive(z.width,"surface width"),run=positive(z.run,"panel run"),cover=positive(z.cover,"effective panel coverage"),repeat=whole(z.repeat,"surface quantity",100);
  const panels=Math.max(1,ceil(width/cover));if(panels<1||panels>500||panels*repeat>5000)throw Error("Use up to 500 panels per surface and 5,000 per repeated surface group.");
  const last=width-(panels-1)*cover;
  const endWidth=z.endWidth==null?width:positive(z.endWidth,"total measured open-end width");
  return {name:z.name||"Surface "+(i+1),width,run,cover,repeat,panels,last,endWidth,estimatedEnds:z.endWidth==null,area:width*run*repeat,totalPanels:panels*repeat,joints:(panels-1)*repeat,joinLength:(panels-1)*run*repeat,edgeLength:2*run*repeat,tapeLength:endWidth*repeat,capLength:endWidth*repeat*endCaps};
 });
 const total=k=>details.reduce((a,z)=>a+z[k],0);
 const multiple=1+reserve/100;
 const panels=total("totalPanels"), joints=total("joints"),join=total("joinLength"),caps=total("capLength"),tape=total("tapeLength");
 let fasteners=null;
 if(opts.fastener){const f=opts.fastener,run=positive(f.run,"fastening run length"),spacing=positive(f.spacing,"approved fastener spacing"),runs=whole(f.runs,"fastening run count",100000);
 const count=(Math.max(1,ceil(run/spacing))+1)*runs;if(count>10000000)throw Error("Fastener count is too large. Check your units.");fasteners={count,withReserve:ceil(count*multiple)};}
 const material=[
 {name:opts.connector==="snap"?"Snap-cap joining assemblies":opts.connector==="other"?"Joining profiles (system to confirm)":"H joining profiles",length:join,withReserve:join*multiple,runs:joints},
 {name:"U end profiles",length:caps,withReserve:caps*multiple},
 {name:"Solid sealing tape (upper ends)",length:tape,withReserve:tape*multiple},
 {name:"Breather / anti-dust tape (lower ends)",length:tape,withReserve:tape*multiple}
 ];
 return {details,panels,joints,area:total("area"),material,edgeLength:total("edgeLength"),fasteners,reserve,estimatedEnds:details.some(z=>z.estimatedEnds)};
}
root.YevroInstall={estimate};
})(typeof globalThis!=="undefined"?globalThis:window);

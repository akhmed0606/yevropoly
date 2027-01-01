(function(){
"use strict";
const $=id=>document.getElementById(id),form=$("install-form"),zones=$("install-zones"),result=$("install-results"),quote=$("install-quote"),error=$("install-error"),unit=$("install-unit");
let count=0,current=null,previous="ft";
const factor=u=>({ft:.3048,in:.0254,m:1,mm:.001}[u]);
const n=v=>Number(v), len=(v,u=unit.value)=>v.trim()===""?NaN:n(v)*factor(u);
const fmt=(v,dec=2)=>Number(v.toFixed(dec)).toLocaleString("en-CA",{maximumFractionDigits:dec});
const outLen=v=>fmt(v/.3048)+" ft / "+fmt(v)+" m";
const outArea=v=>fmt(v/.09290304)+" sq ft / "+fmt(v)+" m²";
function invalidate(){current=null;result.hidden=true;quote.hidden=true;error.textContent="";$("install-summary").value="";}
function addZone(values={}){
 if(zones.children.length>=20)return;
 const id=++count,el=document.createElement("fieldset");el.className="install-zone";
 el.innerHTML='<legend>Surface '+id+'</legend><div class="install-zone-head"><label>Surface name (optional)<input data-name maxlength="80" placeholder="e.g. Roof slope"></label><button type="button" class="cut-secondary install-remove" aria-label="Remove surface '+id+'">Remove</button></div><div class="install-dims"><label>Width across panels <input data-width class="install-dim" inputmode="decimal" type="number" step="any" min="0" required></label><label>Length along flutes <input data-run class="install-dim" inputmode="decimal" type="number" step="any" min="0" required></label><label>Effective panel coverage <input data-cover class="install-dim" inputmode="decimal" type="number" step="any" min="0" required></label><label>Identical surfaces <input data-repeat type="number" min="1" max="100" step="1" required></label></div><details><summary>Measured panel ends (optional)</summary><label>Total open-end width on one end of one surface<input data-end class="install-dim" type="number" step="any" min="0" inputmode="decimal" placeholder="Leave blank for a width-based estimate"></label><p class="cut-small">Use the combined actual widths of all finished panels for one end, excluding profile gaps. Leave blank until these dimensions are confirmed.</p></details>';
 const q=s=>el.querySelector(s);q("[data-name]").value=values.name||"";q("[data-width]").value=values.width??"";q("[data-run]").value=values.run??"";q("[data-cover]").value=values.cover??"";q("[data-repeat]").value=values.repeat??1;q("[data-end]").value=values.end??"";
 q("button").addEventListener("click",()=>{if(zones.children.length>1){el.remove();invalidate();updateButtons()}});
 zones.append(el);updateButtons();return el;
}
function updateButtons(){zones.querySelectorAll(".install-remove").forEach(b=>b.disabled=zones.children.length===1);$("install-add").disabled=zones.children.length>=20}
addZone();
const incoming=new URLSearchParams(location.search);
const projectNames={greenhouse:"Greenhouse",patio:"Patio or pergola cover",glazing:"Commercial roof or wall",other:"Other multiwall glazing"};
const suppliedProject=projectNames[incoming.get("project")],suppliedThickness=incoming.get("thickness")+" mm";
if([...$("install-project").options].some(o=>o.value===suppliedProject))$("install-project").value=suppliedProject;
if([...$("install-thickness").options].some(o=>o.value===suppliedThickness))$("install-thickness").value=suppliedThickness;
$("install-add").addEventListener("click",()=>{let el=addZone();if(el){invalidate();el.querySelector("[data-name]").focus()}});
$("install-example").addEventListener("click",()=>{zones.replaceChildren();serialReset();$("install-project").value="Patio or pergola cover";const f=factor(unit.value);addZone({name:"Patio cover",width:Number((12*.3048/f).toFixed(8)),run:Number((8*.3048/f).toFixed(8)),cover:Number((4*.3048/f).toFixed(8)),repeat:1});invalidate();zones.querySelector("[data-width]").focus()});
function serialReset(){count=0}
unit.addEventListener("change",()=>{for(const i of form.querySelectorAll(".install-dim")){if(i.value!==""&&Number.isFinite(n(i.value)))i.value=Number((n(i.value)*factor(previous)/factor(unit.value)).toFixed(9))}previous=unit.value;invalidate()});
$("install-fasteners").addEventListener("change",()=>{const enabled=$("install-fasteners").checked;$("install-fastener-fields").hidden=!enabled;$("install-fastener-fields").querySelectorAll("input").forEach(i=>i.disabled=!enabled);invalidate()});
form.addEventListener("input",invalidate);
form.addEventListener("submit",e=>{
 e.preventDefault();invalidate();
 try{
 const items=[...zones.children].map((el,i)=>{const q=s=>el.querySelector(s).value;return {name:q("[data-name]").trim()||"Surface "+(i+1),width:len(q("[data-width]")),run:len(q("[data-run]")),cover:len(q("[data-cover]")),repeat:n(q("[data-repeat]")),endWidth:q("[data-end]").trim()===""?null:len(q("[data-end]"))}});
 const opt={reserve:n($("install-reserve").value),endCaps:n($("install-caps").value),connector:$("install-connector").value,fastener:$("install-fasteners").checked?{run:len($("install-fast-run").value),spacing:len($("install-fast-space").value),runs:n($("install-fast-count").value)}:null};
 const plan=YevroInstall.estimate(items,opt);current={plan,opt,thickness:$("install-thickness").value,application:$("install-project").value};render();
 }catch(e){error.textContent=e.message}
});
function cell(tr,v,head=false){const td=document.createElement(head?"th":"td");if(head)td.scope="row";td.textContent=v;tr.append(td)}
function render(){
 const {plan,opt,thickness,application}=current;
 $("install-panels").textContent=fmt(plan.panels,0);
 $("install-area").textContent=fmt(plan.area/.09290304)+" sq ft";
 $("install-area-m").textContent=fmt(plan.area)+" m²";
 $("install-joints").textContent=fmt(plan.joints,0);
 $("install-estimate-note").textContent=plan.estimatedEnds?"End-profile and tape lengths are approximate for surfaces without measured open-end widths. Confirm actual panel widths before ordering.":"End-profile and tape lengths use your measured open-end widths.";
 const tbody=$("install-materials");tbody.replaceChildren();
 plan.material.forEach(m=>{const tr=document.createElement("tr");cell(tr,m.name,true);cell(tr,outLen(m.length));cell(tr,outLen(m.withReserve));tbody.append(tr)});
 if(plan.fasteners){const tr=document.createElement("tr");cell(tr,"Fasteners (entered pattern)",true);cell(tr,fmt(plan.fasteners.count,0));cell(tr,fmt(plan.fasteners.withReserve,0));tbody.append(tr)}
 $("install-fast-note").textContent=plan.fasteners?"Fastener estimate assumes equally spaced fixings including both ends of each entered run. Confirm actual positions, approved hardware and fixing instructions.":"Fasteners not estimated. Enter the approved fixing pattern if known, or ask us to confirm compatible hardware.";
 $("install-edge").textContent="Outside side-edge run (if your system requires separate edge profiles): "+outLen(plan.edgeLength)+". Not included in totals above.";
 const diagrams=$("install-diagrams");diagrams.replaceChildren();
 const ns="http://www.w3.org/2000/svg";
 for(const z of plan.details){
  const fig=document.createElement("figure"),label=document.createElement("figcaption"),svg=document.createElementNS(ns,"svg");
  label.textContent=z.name+" · "+z.panels+" panel"+(z.panels===1?"":"s")+" per surface · "+z.repeat+" identical surface"+(z.repeat===1?"":"s");
  svg.setAttribute("viewBox","0 0 320 112");svg.setAttribute("role","img");svg.setAttribute("aria-label",z.name+": "+z.panels+" panels, channels along the panel run");
  function add(tag,attrs,txt){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(txt)e.textContent=txt;svg.append(e)}
  add("rect",{x:10,y:12,width:300,height:86,rx:2,fill:"#e6f2f6",stroke:"#527084"});
  if(z.panels<=40){
   for(let j=1;j<z.panels;j++){const x=10+300*(j*z.cover/z.width);add("line",{x1:x,y1:12,x2:x,y2:98,stroke:"#315e77","stroke-width":2})}
  }else{add("text",{x:160,y:59,"text-anchor":"middle","font-size":13,fill:"#315e77"},z.panels+" panels (diagram simplified)")}
  add("line",{x1:10,y1:12,x2:310,y2:12,stroke:"#b48b42","stroke-width":4});
  add("line",{x1:10,y1:98,x2:310,y2:98,stroke:"#42816a","stroke-width":4});
  if(z.panels<=40){add("line",{x1:160,y1:32,x2:160,y2:76,stroke:"#315e77","stroke-width":1.5,"stroke-dasharray":"4 3"});add("path",{d:"M155 70 L160 77 L165 70",fill:"none",stroke:"#315e77","stroke-width":1.5})}
  fig.append(svg,label);const p=document.createElement("p");p.className="cut-small";p.textContent="Across: "+outLen(z.width)+" · Along flutes: "+outLen(z.run)+". Final bay coverage: "+outLen(z.last)+" (not a cut size).";fig.append(p);diagrams.append(fig)
 }
 const lines=["Application: "+application,"Thickness: "+thickness,"Joining system: "+$("install-connector").selectedOptions[0].textContent,"Capped ends per panel: "+opt.endCaps,"Estimated installed panels: "+plan.panels,"Area: "+outArea(plan.area),"Reserve on accessories: "+plan.reserve+"%"];
 plan.details.forEach(z=>lines.push(z.name+": "+outLen(z.width)+" across × "+outLen(z.run)+" along flutes; "+z.repeat+" surface(s), "+z.panels+" panels each, "+outLen(z.cover)+" effective coverage; open ends "+outLen(z.endWidth)+(z.estimatedEnds?" (estimated)":" (measured)")+" per surface per end"));
 plan.material.forEach(m=>lines.push(m.name+": "+outLen(m.length)+" net; "+outLen(m.withReserve)+" incl. reserve"));
 if(plan.fasteners)lines.push("Fasteners: "+plan.fasteners.count+" net / "+plan.fasteners.withReserve+" incl. reserve; "+opt.fastener.runs+" runs, "+outLen(opt.fastener.run)+" per run, approved interval entered "+outLen(opt.fastener.spacing));else lines.push("Fastener pattern to confirm.");
 lines.push("Outside side-edge runs: "+outLen(plan.edgeLength)+" (not included in totals).","Planning estimate only; actual cut dimensions, structural requirements, compatible accessories and supply formats to be confirmed.");
 $("install-summary").defaultValue=$("install-summary").value=lines.join("\n");
 result.hidden=false;quote.hidden=false;result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
$("install-download").addEventListener("click",()=>{if(!current)return;const blob=new Blob([$("install-summary").value],{type:"text/plain;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="yevro-installation-material-list.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$("install-print").addEventListener("click",()=>window.print());
})();

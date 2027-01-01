(function(){
"use strict";
const $=id=>document.getElementById(id), rows=$("cut-rows"), form=$("cut-form"), result=$("cut-results"), error=$("cut-error"), unit=$("cut-unit");
let previous="in", serial=0, current=null;
const factor=u=>u==="in"?25.4:1, num=(v,u)=>YevroCut.parseSize(v)*factor(u);
const fmt=(v,u=unit.value)=>Number((v/factor(u)).toFixed(u==="in"?3:2)).toString();
const dimension=(w,l)=>fmt(w)+" × "+fmt(l)+" "+unit.value;
const converted=new WeakMap();
const precise=(mm,u=unit.value)=>Number((mm/factor(u)).toFixed(9)).toString();
function inputMM(input,u=unit.value){
 const prior=converted.get(input);
 return prior&&prior.text===input.value&&prior.unit===u?prior.mm:num(input.value,u);
}
function setMM(input,mm,u=unit.value){
 input.value=precise(mm,u);converted.set(input,{text:input.value,unit:u,mm});
}
function invalidate(){current=null;result.hidden=true;$("cut-quote").hidden=true;error.textContent="";}
function add(w="",l="",q=1){
 const id=++serial, row=document.createElement("div");row.className="cut-row";row.dataset.id=id;
 row.innerHTML='<span class="cut-letter" aria-label="Piece '+id+'">P'+id+'</span><label>Width<input class="cut-dim cut-width" inputmode="decimal" value="" required></label><label>Length<input class="cut-dim cut-length" inputmode="decimal" value="" required></label><label>Qty<input class="cut-qty" type="number" min="1" max="500" value="1" required></label><button class="cut-remove" type="button" aria-label="Remove piece '+id+'">×</button>';
 row.querySelector(".cut-width").value=w;row.querySelector(".cut-length").value=l;row.querySelector(".cut-qty").value=q;
 row.querySelector("button").addEventListener("click",()=>{if(rows.children.length>1){row.remove();invalidate()}else{row.querySelectorAll(".cut-dim").forEach(i=>i.value="");invalidate()}});
 rows.append(row);
}
const incoming=new URLSearchParams(location.search);
const suppliedMaterial=incoming.get("material"),suppliedThickness=incoming.get("thickness");
if(["solid","multiwall"].includes(suppliedMaterial)){
 $("cut-material").value=suppliedMaterial;$("cut-rotation").disabled=suppliedMaterial==="multiwall";add();
}else add();
if([...$("cut-thickness").options].some(o=>o.value===suppliedThickness))$("cut-thickness").value=suppliedThickness;
$("cut-example").addEventListener("click",()=>{
 if(rows.children.length>1||[...rows.querySelectorAll(".cut-dim")].some(i=>i.value.trim()!=="")){
  if(!window.confirm("Replace the current cut list with an example?"))return;
 }
 rows.replaceChildren();serial=0;add("", "",4);
 const row=rows.lastElementChild;setMM(row.querySelector(".cut-width"),23*25.4);setMM(row.querySelector(".cut-length"),47*25.4);
 invalidate();row.querySelector("input").focus();
});
$("cut-add").addEventListener("click",()=>{if(rows.children.length>=40){error.textContent="Use up to 40 different piece sizes.";return}add();invalidate();rows.lastElementChild.querySelector("input").focus()});
$("cut-stock").addEventListener("change",()=>{$("cut-custom").hidden=$("cut-stock").value!=="custom";$("cut-custom").querySelectorAll("input").forEach(i=>i.disabled=$("cut-custom").hidden);invalidate()});
$("cut-material").addEventListener("change",()=>{$("cut-rotation").checked=false;$("cut-rotation").disabled=$("cut-material").value==="multiwall";invalidate()});
unit.addEventListener("change",()=>{for(const i of form.querySelectorAll(".cut-dim")){if(i.value.trim()!==""){const v=inputMM(i,previous);if(Number.isFinite(v))setMM(i,v)}}previous=unit.value;invalidate()});
form.addEventListener("input",e=>{if(e.target.matches(".cut-dim"))converted.delete(e.target);invalidate()});
form.addEventListener("submit",e=>{
 e.preventDefault();invalidate();
 try{
 const stockVal=$("cut-stock").value;
 const stocks=stockVal==="custom"?[{w:inputMM($("cut-stock-w")),l:inputMM($("cut-stock-l"))}]:(stockVal==="compare"?["48x96","48x144","48x192","72x144"]:[stockVal]).map(s=>{const [w,l]=s.split("x").map(Number);return {w:w*25.4,l:l*25.4}});
 const parts=[...rows.children].map(r=>({id:Number(r.dataset.id),w:inputMM(r.querySelector(".cut-width")),l:inputMM(r.querySelector(".cut-length")),qty:Number(r.querySelector(".cut-qty").value)}));
 const opt={kerf:inputMM($("cut-kerf")),trim:inputMM($("cut-trim")),rotate:$("cut-rotation").checked};
 const plans=stocks.map(s=>YevroCut.optimize(s,parts,opt));
 const valid=plans.filter(p=>!p.impossible).sort((a,b)=>a.area-b.area||a.sheets.length-b.sheets.length);
 if(!valid.length)throw Error("One or more pieces will not fit the selected stock size(s), with these trim, blade width and rotation settings. Check the dimensions or choose a larger sheet.");
 const p=valid[0];current={p,parts,opt,material:$("cut-material").selectedOptions[0].textContent,thickness:$("cut-thickness").selectedOptions[0].textContent,plans};
 render();
 }catch(err){error.textContent=err.message}
});
function render(){
 const {p,parts,opt,material,thickness,plans}=current;
 $("cut-sheets").textContent=p.sheets.length;
 $("cut-size").textContent=dimension(p.stock.w,p.stock.l);
 $("cut-use").textContent=(p.utilization*100).toFixed(1)+"%";
 $("cut-unused").textContent=((1-p.utilization)*100).toFixed(1)+"%";
 $("cut-breakdown").textContent=parts.reduce((s,x)=>s+x.qty,0)+" pieces planned. Unused area includes trim, kerf and remaining offcuts.";
 const alternatives=$("cut-alternatives");alternatives.replaceChildren();
 for(const a of plans){const tr=document.createElement("tr");for(const value of [dimension(a.stock.w,a.stock.l),a.impossible?"Does not fit":String(a.sheets.length),a.impossible?"—":(a.utilization*100).toFixed(1)+"%"]){const td=document.createElement("td");td.textContent=value;tr.append(td)}alternatives.append(tr)}
 const diagrams=$("cut-diagrams");diagrams.replaceChildren();
 const ns="http://www.w3.org/2000/svg",colors=["#b9d9e9","#cbded2","#f0d6a2","#cdd2ec","#e2c9d8"];
 for(let i=0;i<Math.min(24,p.sheets.length);i++){
 const sheet=p.sheets[i], figure=document.createElement("figure"), cap=document.createElement("figcaption"), svg=document.createElementNS(ns,"svg");
 cap.textContent="Sheet "+(i+1)+" · "+dimension(p.stock.w,p.stock.l);
 svg.setAttribute("viewBox","0 0 "+p.stock.w+" "+p.stock.l);svg.setAttribute("role","img");svg.setAttribute("aria-label","Cut layout for sheet "+(i+1));
 function rect(x,y,w,l,fill){const r=document.createElementNS(ns,"rect");for(const [k,v]of Object.entries({x,y,width:w,height:l,fill,stroke:"#527084","stroke-width":Math.max(p.stock.w,p.stock.l)/500}))r.setAttribute(k,v);svg.append(r)}
 rect(0,0,p.stock.w,p.stock.l,"#edf2f5");
 for(const a of sheet.pieces){
 rect(a.x,a.y,a.w,a.l,colors[(a.id-1)%colors.length]);
 if(a.w>p.stock.w*.07&&a.l>p.stock.l*.035){const label=document.createElementNS(ns,"text");label.setAttribute("x",a.x+a.w/2);label.setAttribute("y",a.y+a.l/2);label.setAttribute("text-anchor","middle");label.setAttribute("dominant-baseline","middle");label.setAttribute("font-size",Math.min(a.w*.35,a.l*.25,p.stock.w*.045));label.setAttribute("fill","#18394c");label.textContent="P"+a.id;svg.append(label)}
 }
 figure.append(svg,cap);diagrams.append(figure)
 }
 $("cut-diagram-note").textContent=(p.sheets.length>24?"First 24 sheets shown. Download the full layout for all sheets. ":"")+(material.startsWith("Multiwall")?"Length runs along the flutes in this plan. Confirm sheet flute direction with your supplier.":"Confirm usable dimensions before cutting.");
 const list=parts.map(x=>"P"+x.id+": "+dimension(x.w,x.l)+" × "+x.qty).join("\n");
 $("cut-summary").defaultValue=$("cut-summary").value=material+"\nPlanning thickness: "+thickness+"\nSelected nominal sheet: "+dimension(p.stock.w,p.stock.l)+"\nEstimated sheet count: "+p.sheets.length+"\nBlade width: "+fmt(opt.kerf)+" "+unit.value+"; edge trim: "+fmt(opt.trim)+" "+unit.value+" per edge\nRotate pieces: "+(opt.rotate?"Yes":"No")+"\n"+list;
 result.hidden=false;$("cut-quote").hidden=false;result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
$("cut-download").addEventListener("click",()=>{if(!current)return;const {p}=current,u=unit.value;const records=[["Sheet","Piece","X ("+u+")","Y ("+u+")","Width ("+u+")","Length ("+u+")","Rotated","Stock width ("+u+")","Stock length ("+u+")"]];p.sheets.forEach((s,i)=>s.pieces.forEach(a=>records.push([i+1,"P"+a.id,precise(a.x),precise(a.y),precise(a.w),precise(a.l),a.turned?"Yes":"No",precise(p.stock.w),precise(p.stock.l)])));const url=URL.createObjectURL(new Blob([records.map(r=>r.join(",")).join("\r\n")],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="yevro-cut-layout.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$("cut-print").addEventListener("click",()=>window.print());
})();

(function(){
"use strict";
const $=id=>document.getElementById(id),form=$("thickness-form"),result=$("thickness-result"),quote=$("thickness-quote"),err=$("thickness-error");
let current=null;
function invalidate(){current=null;result.hidden=true;quote.hidden=true;err.textContent="";$("thickness-summary").value="";}
form.addEventListener("change",invalidate);
form.addEventListener("reset",()=>{invalidate()});
function node(tag,txt,cls){const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n}
function link(text,url){const a=node("a",text,"cut-secondary");a.href=url;return a}
function params(o){return new URLSearchParams(o).toString()}
form.addEventListener("submit",e=>{e.preventDefault();invalidate();try{const application=$("thickness-application").value,priority=$("thickness-priority").value,exposure=$("thickness-exposure").value;
current={applicationKey:application,...YevroThickness.compare(application,priority,exposure)};render()}catch(e){err.textContent=e.message}});
function render(){
 const r=current;$("thickness-headline").textContent=r.headline;$("thickness-why").textContent=r.why;$("thickness-finish").textContent=r.finish;$("thickness-uv").textContent=r.uv;
 const cards=$("thickness-options");cards.replaceChildren();
 for(const o of r.options){const card=node("article","","thickness-option"),type=node("span",o.material==="solid"?"Solid sheet":"Multiwall sheet","thickness-tag");card.append(type,node("h3",o.title),node("p",o.note));
 const urls={material:o.material};if(o.mm!==null)urls.thickness=String(o.mm);
 const actions=node("div","","thickness-actions");actions.append(link("Plan sheet cuts","/polycarbonate-sheet-calculator?"+params(urls)));
 if(o.material==="multiwall"&&["greenhouse","patio","glazing","other"].includes(r.applicationKey)){const q={project:r.applicationKey};if(o.mm!==null)q.thickness=String(o.mm);actions.append(link("Estimate accessories","/polycarbonate-installation-calculator?"+params(q)))}
 card.append(actions);cards.append(card);
 }
 const checks=$("thickness-checks");checks.replaceChildren();r.checks.forEach(x=>checks.append(node("li",x)));
 const lines=["Application: "+r.application,"Main priority: "+r.priority,"Exposure: "+r.exposure,"Options to compare: "+r.options.map(o=>o.title).join("; "),r.finish,r.uv,"To confirm: "+r.checks.join(" | "),"Educational shortlist only; no approved thickness selected."];
 $("thickness-summary").defaultValue=$("thickness-summary").value=lines.join("\n");quote.hidden=false;result.hidden=false;result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
$("thickness-download").addEventListener("click",()=>{if(!current)return;const url=URL.createObjectURL(new Blob([$("thickness-summary").value],{type:"text/plain;charset=utf-8"}));const a=node("a");a.href=url;a.download="yevro-polycarbonate-selection.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
})();

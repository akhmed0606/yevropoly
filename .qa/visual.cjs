const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const routes=['/','/about','/multiwall','/solid-polycarbonate','/polycarbonate-profiles','/warehouse-inventory','/logistics-delivery','/container-program','/greenhouse-polycarbonate-panels','/polycarbonate-roofing','/industrial-polycarbonate-glazing','/warranty','/terms','/privacy'];
const sizes=[{name:'desktop',width:1440,height:900},{name:'laptop',width:1280,height:800},{name:'tablet',width:768,height:1024},{name:'mobile',width:390,height:844},{name:'small-mobile',width:320,height:720}];
const out='qa-results';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});const results=[];
 for(const size of sizes){
  const context=await browser.newContext({viewport:{width:size.width,height:size.height},deviceScaleFactor:1,isMobile:size.name.includes('mobile'),hasTouch:size.name.includes('mobile')});
  await context.route('https://formspree.io/**',r=>r.abort());
  for(const route of routes){
    const page=await context.newPage(), errors=[],bad=[];
    page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:8765'))bad.push(`${r.status()} ${r.url()}`)});
    const response=await page.goto('http://127.0.0.1:8765'+route,{waitUntil:'domcontentloaded',timeout:30000});
    await page.evaluate(async()=>{await document.fonts.ready; await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{})}));});
    const data=await page.evaluate(()=>{
      const w=document.documentElement.clientWidth;
      const overflow=[...document.querySelectorAll('h1,h2,h3,p,input,select,textarea,button,a,img,table,article,.product-hero,.hero,.quote-card')].filter(el=>{
        const s=getComputedStyle(el),r=el.getBoundingClientRect();if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none'||el.closest('.dropdown-menu,.nav-menu,.spec-table-wrapper'))return false;
        return r.right>w+2||r.left< -2;
      }).map(el=>({tag:el.tagName,cls:el.className,text:(el.innerText||el.alt||'').slice(0,75),x:Math.round(el.getBoundingClientRect().x),r:Math.round(el.getBoundingClientRect().right)})).slice(0,15);
      const hero=document.querySelector('h1');const header=document.querySelector('header'); const form=document.querySelector('#contact-form');
      const broken=[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.getAttribute('src'));
      return {viewport:w,docWidth:document.documentElement.scrollWidth,overflow,broken,h1:hero?.innerText,heroTop:hero?.getBoundingClientRect().top,headerBottom:header?.getBoundingClientRect().bottom,formRequired:form?[...form.querySelectorAll('[required]')].map(e=>e.name):null};
    });
    let menu=null;
    if(size.width<=1100){const toggle=page.locator('.mobile-toggle'); await toggle.click();menu={open:await toggle.getAttribute('aria-expanded'),visible:await page.locator('#main-nav').isVisible()};if(route==='/'&&size.name==='mobile')await page.screenshot({path:`${out}/mobile-menu.jpg`,type:'jpeg',quality:84});await page.keyboard.press('Escape');menu.closed=await toggle.getAttribute('aria-expanded');}
    if(size.name==='desktop'||size.name==='mobile'){const slug=route==='/'?'home':route.slice(1);await page.screenshot({path:`${out}/${size.name}-${slug}.jpg`,type:'jpeg',quality:82,fullPage:true,animations:'disabled'});}
    const row={route,size:size.name,status:response.status(),...data,menu,errors,bad};results.push(row);console.log('QA '+JSON.stringify(row));await page.close();
  }await context.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));
 const failures=results.filter(r=>r.status!==200||r.docWidth>r.viewport+1||r.overflow.length||r.broken.length||r.errors.length||r.bad.length||(r.menu&&(r.menu.open!=='true'||!r.menu.visible||r.menu.closed!=='false'))||r.heroTop<r.headerBottom-1||(r.formRequired&&r.formRequired.sort().join(',')!=='email,name'));
 console.log('SUMMARY '+JSON.stringify({pages:routes.length,viewports:sizes.length,renders:results.length,failures:failures.map(r=>({route:r.route,size:r.size,overflow:r.overflow,broken:r.broken,errors:r.errors,bad:r.bad,heroTop:r.heroTop,headerBottom:r.headerBottom}))}));
})().catch(e=>{console.error(e);process.exit(1)});

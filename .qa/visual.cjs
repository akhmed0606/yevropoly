const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const routes=['/','/about','/multiwall','/solid-polycarbonate','/polycarbonate-profiles','/warehouse-inventory','/logistics-delivery','/container-program','/greenhouse-polycarbonate-panels','/polycarbonate-roofing','/industrial-polycarbonate-glazing','/warranty','/terms','/privacy'];
const sizes=[{name:'desktop',width:1440,height:900},{name:'laptop',width:1280,height:800},{name:'nav-boundary',width:1201,height:850},{name:'tablet',width:768,height:1024},{name:'mobile',width:390,height:844},{name:'small-mobile',width:320,height:720}];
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
    if(size.name==='desktop'||size.name==='mobile'){const slug=route==='/'?'home':route.slice(1);await page.screenshot({path:`${out}/${size.name}-${slug}.jpg`,type:'jpeg',quality:82,fullPage:true,animations:'disabled'});}
    let menu=null, dropdown=null;
    if(size.width<=1200){
      const toggle=page.locator('.mobile-toggle');await toggle.click();
      const nav=page.locator('#main-nav');
      let visible=false;
      try{await nav.waitFor({state:'visible',timeout:3000});await page.waitForFunction(()=>Math.abs(document.querySelector('#main-nav').getBoundingClientRect().left)<2,{},{timeout:3000});visible=true;}catch{}
      menu={open:await toggle.getAttribute('aria-expanded'),visible};
      if(route==='/'&&size.name==='mobile'&&visible)await page.screenshot({path:`${out}/mobile-menu.jpg`,type:'jpeg',quality:84,animations:'disabled'});
      await page.keyboard.press('Escape');menu.closed=await toggle.getAttribute('aria-expanded');
      await nav.waitFor({state:'hidden',timeout:3000}).catch(()=>{});menu.hidden=!(await nav.isVisible());
    } else {
      const link=page.locator('#main-nav .nav-dropdown').first();await link.hover();const sub=link.locator('.dropdown-menu');await sub.waitFor({state:'visible',timeout:3000}).catch(()=>{});dropdown=await sub.isVisible();
    }
    const checklist=await page.evaluate(()=>{const e=document.querySelector('.quality-checklist li');return e?getComputedStyle(e).color:null;});
    const row={route,size:size.name,status:response.status(),...data,menu,dropdown,checklist,errors,bad};results.push(row);console.log('QA '+JSON.stringify(row));await page.close();
  }await context.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));
 const failures=results.filter(r=>r.status!==200||r.docWidth>r.viewport+1||r.overflow.length||r.broken.length||r.errors.length||r.bad.length||(r.menu&&(r.menu.open!=='true'||!r.menu.visible||r.menu.closed!=='false'||!r.menu.hidden))||r.dropdown===false||(r.checklist&&r.checklist!=='rgb(51, 65, 85)')||r.heroTop<r.headerBottom-1||(r.formRequired&&r.formRequired.sort().join(',')!=='email,name'));
 console.log('SUMMARY '+JSON.stringify({pages:routes.length,viewports:sizes.length,renders:results.length,failures:failures.map(r=>({route:r.route,size:r.size,overflow:r.overflow,broken:r.broken,errors:r.errors,bad:r.bad,heroTop:r.heroTop,headerBottom:r.headerBottom,menu:r.menu,dropdown:r.dropdown,checklist:r.checklist}))}));
 if(failures.length) process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});

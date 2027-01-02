'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const pages=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>https:\/\/yevropolycarbonate\.ca(\/[^<]*)<\/loc>/g)].map(x=>x[1]);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.xml':'application/xml','.txt':'text/plain'};
const server=http.createServer((req,res)=>{try{let requestPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(requestPath==='/')requestPath='/index.html';let file=path.resolve(root,'.'+requestPath);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}if(!fs.existsSync(file)&&!path.extname(file))file+='.html';if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end('Not found');return}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)}catch{res.writeHead(400).end()}});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});const errors=[],missing=[],failures=[];fs.mkdirSync(path.join(root,'qa-screenshots'),{recursive:true});
 try{
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce',acceptDownloads:true});
  const page=await context.newPage();let here='';
  page.on('pageerror',error=>errors.push(width+' '+here+' '+error.message));
  page.on('response',response=>{if(response.url().startsWith(base)&&response.status()>=400)missing.push(width+' '+here+' '+response.url()+' '+response.status())});
  // External fonts/icons are optional during offline testing. No real form submissions.
  await page.route(/https?:\/\/(?!127\.0\.0\.1)/,route=>route.abort());
  for(const route of pages){here=route;
   try{
    await page.goto(base+route,{waitUntil:'domcontentloaded'});assert.equal(await page.locator('h1').count(),1,'one H1');assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://yevropolycarbonate.ca'+route,'canonical');
    const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,header:document.querySelector('.header').getBoundingClientRect().right,images:[...document.images].filter(x=>x.complete&&x.naturalWidth===0).map(x=>x.getAttribute('src'))}));assert(layout.scroll<=layout.width+1,`page overflow (${layout.scroll} > ${layout.width})`);assert(layout.header<=layout.width+1,'header overflow');
    if(width===1440||width===390||(width===768&&['/resources','/solid-vs-multiwall-polycarbonate'].includes(route))){if(['/', '/project-tools','/polycarbonate-sheet-calculator','/polycarbonate-installation-calculator','/polycarbonate-thickness-guide','/polycarbonate-overhead-doors','/resources','/solid-vs-multiwall-polycarbonate'].includes(route))await page.screenshot({path:path.join(root,'qa-screenshots',(route.slice(1)||'home')+'-'+width+'.png'),fullPage:false,animations:'disabled'});}
    assert.equal(await page.locator('#main-nav a[href="/polycarbonate-overhead-doors"]').count(),1,'door page navigation');
    assert.equal(await page.locator('#main-nav a[href="/resources"]').count(),1,'resources navigation');
    assert.equal(await page.locator('.footer-company a[href="/resources"]').count(),1,'resources footer');
    console.log('PAGE PASS',width,route)
   }catch(e){failures.push(width+' '+route+' '+e.message)}
  }
  here='resources navigation';
  try{
   await page.goto(base+'/');if(width<=1200)await page.locator('.mobile-toggle').click();await page.locator('#main-nav a[href="/resources"]').click();assert(page.url().endsWith('/resources'));assert.equal(await page.locator('#main-nav a[aria-current="page"]').getAttribute('href'),'/resources');
   assert.equal(await page.locator('#articles .resource-card').count(),1);await page.locator('#articles a[href="/solid-vs-multiwall-polycarbonate"]').click();assert(page.url().endsWith('/solid-vs-multiwall-polycarbonate'));assert.equal(await page.locator('.resource-article table').count(),2);for(const photo of await page.locator('.resource-photo-pair img').all()){await photo.evaluate(img=>img.decode());assert(await photo.evaluate(img=>img.naturalWidth>0));}await page.locator('.resource-article-aside a[href="/polycarbonate-sheet-calculator"]').click();assert(page.url().endsWith('/polycarbonate-sheet-calculator'));await page.goto(base+'/resources');await page.getByRole('navigation',{name:'Resource categories'}).getByRole('link',{name:'Free calculators'}).click();assert(page.url().endsWith('#calculators'));await page.locator('.resource-card a[href="/polycarbonate-sheet-calculator"]').click();assert(page.url().endsWith('/polycarbonate-sheet-calculator'));
   await page.goto(base+'/resources');await page.locator('.resource-card a[href="/polycarbonate-overhead-doors"]').click();assert(page.url().endsWith('/polycarbonate-overhead-doors'));console.log('RESOURCES PASS',width);
  }catch(e){failures.push(width+' resources flow '+e.message)}
  here='overhead door inquiry';
  try{
   await page.goto(base+'/polycarbonate-overhead-doors');assert.equal(await page.locator('input[name=page]').inputValue(),'Overhead Door Glazing page');assert.equal(await page.locator('input[name=_subject]').inputValue(),'New Yevro Overhead Door Manufacturer Inquiry');assert.equal(await page.locator('#main-nav a[aria-current=page]').getAttribute('href'),'/polycarbonate-overhead-doors');
   await page.getByRole('link',{name:'Request Manufacturer Pricing',exact:true}).click();assert(page.url().endsWith('#quote'));
   let sent=false;const handler=async route=>{assert(route.request().postData().includes('New Yevro Overhead Door Manufacturer Inquiry')||route.request().postData().includes('New+Yevro+Overhead+Door+Manufacturer+Inquiry'));sent=true;await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"ok":true}'})};await page.route('https://formspree.io/**',handler);await page.locator('#contact-form input[name=name]').fill('QA Door Buyer');await page.locator('#contact-form input[name=email]').fill('test@example.com');await page.locator('#contact-form button[type=submit]').click();await page.getByText('Thanks! We have received your inquiry',{exact:false}).waitFor();assert(sent);await page.unroute('https://formspree.io/**',handler);
  }catch(e){failures.push(width+' door inquiry '+e.message)}
  here='end-to-end tools';
  try{
   await page.goto(base+'/');const menu=page.locator('.mobile-toggle'),project=page.getByRole('button',{name:'Toggle Project Tools menu'});if(width<=1200)await menu.click();await project.click();assert.equal(await project.getAttribute('aria-expanded'),'true');await page.locator('#main-nav').getByRole('link',{name:'Thickness Guide',exact:true}).click();assert(page.url().endsWith('/polycarbonate-thickness-guide'));
   await page.locator('#thickness-application').selectOption('greenhouse');await page.locator('#thickness-priority').selectOption('thermal');await page.locator('#thickness-exposure').selectOption('cold');await page.locator('#thickness-form button[type=submit]').click();await page.locator('#thickness-result').waitFor({state:'visible'});
   await page.locator('.thickness-option').filter({hasText:'16 mm multiwall'}).getByRole('link',{name:'Plan sheet cuts'}).click();await page.waitForFunction(()=>document.querySelector('#cut-material')?.value==='multiwall'&&document.querySelector('#cut-thickness')?.value==='16',null,{timeout:5000});assert.equal(await page.locator('#cut-material').inputValue(),'multiwall');assert.equal(await page.locator('#cut-thickness').inputValue(),'16');assert.equal(await page.locator('.cut-width').first().inputValue(),'');
   await page.locator('#cut-example').click();await page.locator('#cut-form button[type=submit]').click();assert.equal(await page.locator('#cut-sheets').textContent(),'1');assert.equal(await page.locator('#cut-use').textContent(),'93.8%');
   await page.locator('#cut-unit').selectOption('mm');await page.locator('#cut-unit').selectOption('in');assert.equal(await page.locator('.cut-width').first().inputValue(),'23');
   await page.locator('#cut-form button[type=submit]').click();assert.equal(await page.locator('#cut-sheets').textContent(),'1');
   let d=page.waitForEvent('download');await page.locator('#cut-download').click();assert.equal((await d).suggestedFilename(),'yevro-cut-layout.csv');
   if(width===390||width===1440)await page.screenshot({path:path.join(root,'qa-screenshots','cut-result-'+width+'.png'),fullPage:false,animations:'disabled'});
   await page.goto(base+'/polycarbonate-installation-calculator?project=patio&thickness=8');assert.equal(await page.locator('#install-thickness').inputValue(),'8 mm');await page.locator('#install-example').click();await page.locator('#install-form button[type=submit]').click();assert.equal(await page.locator('#install-panels').textContent(),'3');assert.equal(await page.locator('#install-joints').textContent(),'2');assert((await page.locator('#install-materials').textContent()).includes('16 ft'));
   await page.locator('#install-unit').selectOption('mm');assert.equal(await page.locator('[data-width]').first().inputValue(),'3657.6');await page.locator('#install-add').click();let zone=page.locator('.install-zone').last();await zone.locator('[data-width]').fill('2400');await zone.locator('[data-run]').fill('2000');await zone.locator('[data-cover]').fill('1200');await zone.locator('[data-repeat]').fill('2');await page.locator('#install-reserve').fill('10');
   await page.locator('#install-form .cut-settings summary').click();await page.locator('#install-fasteners').check();await page.locator('#install-fast-run').fill('2000');await page.locator('#install-fast-space').fill('500');await page.locator('#install-fast-count').fill('3');await page.locator('#install-form button[type=submit]').click();assert.equal(await page.locator('#install-panels').textContent(),'7');assert((await page.locator('#install-summary').inputValue()).includes('Fasteners: 15 net / 17 incl. reserve'));
   let sent=false;await page.route('https://formspree.io/**',async route=>{assert(route.request().postData().includes('material_list'));assert(route.request().postData().includes('QA Test Buyer'));sent=true;await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"ok":true}'})});await page.locator('#contact-form input[name=name]').fill('QA Test Buyer');await page.locator('#contact-form input[name=email]').fill('test@example.com');await page.locator('#contact-form button[type=submit]').click();await page.getByText('Thanks! We have received your inquiry',{exact:false}).waitFor();assert(sent,'mocked quote was sent');
   console.log('FLOW PASS',width);
  }catch(e){failures.push(width+' tool flow '+e.message)}
  await context.close();
 }
 console.log(JSON.stringify({pages:pages.length,viewports:4,jsErrors:errors,missingAssets:missing,failures},null,2));
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(failures,[]);
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});

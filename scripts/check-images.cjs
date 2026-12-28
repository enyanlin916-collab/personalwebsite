const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const local='http://portfolio.test/';
const order=['openhouse','compositing','brand','figma','photography'];
const metadata=JSON.parse(fs.readFileSync('web-images/responsive/sizes.json','utf8'));
async function test(browser,width) {
 const small=width<768;
 const context=await browser.newContext({viewport:{width,height:small?844:900},isMobile:small,deviceScaleFactor:small?2:1,reducedMotion:'reduce'});
 for (const name of ['index',...order]) {
  const p=await context.newPage(), errors=[], files=new Set();
  p.setDefaultTimeout(7000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
    const url=route.request().url();
    if (!url.startsWith(local)) return route.abort();
    const filename=decodeURIComponent(new URL(url).pathname.slice(1));
    if (filename.includes('..')||path.isAbsolute(filename)||!fs.existsSync(filename)) {
      if(route.request().resourceType()==='image') errors.push('not found '+filename);
      return route.abort();
    }
    if (route.request().resourceType()==='image') files.add(filename);
    return route.fulfill({path:filename});
  });
  await p.goto(local+name+'.html');
  await p.waitForTimeout(350);
  const bytes=()=>[...files].reduce((sum,n)=>sum+fs.statSync(n).size,0);
  console.log('INITIAL',width,name,bytes(),[...files].join(','));
  if (name==='index') {
    assert.deepEqual(await p.locator('a.project-link').evaluateAll(a=>a.map(el=>el.getAttribute('href'))),order.map(n=>n+'.html'));
  } else {
    const i=order.indexOf(name);
    assert.deepEqual(await p.locator('.fnav a').evaluateAll(a=>a.map(a=>a.getAttribute('href'))),[order[i-1],order[i+1]].filter(Boolean).map(n=>n+'.html'));
  }
  await p.evaluate(async()=>{
    await Promise.all([...document.images].filter(img=>img.hasAttribute('src')).map(async img=>{
      img.loading='eager';
      try{await img.decode()}catch{throw Error('decode '+img.src)}
      if(!img.naturalWidth)throw Error('no width '+img.src)
    }));
  });
  console.log('SCROLLED',width,name,bytes());
  if(name==='photography'){
   await p.locator('.tl-items .grid .shot').first().evaluate(el=>el.click());
   await p.waitForFunction(()=>document.querySelector('#lb-pic img')?.naturalWidth>0);
   await p.keyboard.press('ArrowRight');
   await p.waitForFunction(()=>document.querySelector('#lb-pic img')?.src.includes('cafe02')&&document.querySelector('#lb-pic img').naturalWidth>0);
   await p.keyboard.press('ArrowRight');
   await p.keyboard.press('ArrowLeft');
   await p.waitForFunction(()=>document.querySelector('#lb-pic img')?.src.endsWith('/gallery/cafe02.jpg')&&document.querySelector('#lb-pic img').naturalWidth>0);
   await p.keyboard.press('Escape');
   assert(await p.locator('#lb').isHidden());
  }else if(name==='openhouse'){
   await p.locator('.post-card').nth(2).evaluate(el=>el.click());
   await p.waitForFunction(()=>document.querySelector('#phone-img').currentSrc.includes('post3') && document.querySelector('#phone-img').naturalWidth>0);
  }else if(name==='figma'){
   await p.locator('#stack-next').evaluate(el=>el.click());
   await p.waitForFunction(()=>document.getElementById('stack-now').textContent==='02');
   for(let i=3;i<=8;i++){
    await p.waitForFunction(()=>!document.getElementById('stack-next').disabled);
    await p.locator('#stack-next').evaluate(el=>el.click());
    await p.waitForFunction(j=>document.getElementById('stack-now').textContent===('0'+j)&&document.querySelector('.paper.is-current img')?.naturalWidth>0,i);
   }
   await p.locator('#mx-next').evaluate(el=>el.click());
   await p.waitForFunction(()=>document.getElementById('mx-img').currentSrc.includes('mobile02')&&document.getElementById('mx-img').naturalWidth>0);
   await p.locator('button[data-src]').nth(2).evaluate(el=>el.click());
   await p.waitForFunction(()=>document.getElementById('wf-img').currentSrc.includes('wireframe03')&&document.getElementById('wf-img').naturalWidth>0);
  }
  console.log('BROWSED',width,name,bytes());
  assert.deepEqual(errors,[]);
  await p.close();
 }
 await context.close();
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{for(const w of [390,1440]) await test(b,w)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
// Runs in a short-lived process with a stripped environment. Generated JS runs only in Chrome.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
const dir=process.argv[2];const html=await fs.readFile(path.join(dir,'preview.html'),'utf8');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,timeout:15000,env:{PATH:process.env.PATH,HOME:dir,TMPDIR:process.env.TMPDIR||'/tmp'}});
const report={version:1,checkedAt:new Date().toISOString(),status:'passed',viewports:[],runtimeErrors:[],blockedRequests:[],limitations:['截图用于人工视觉复核，未执行 Figma 像素比对或美观判断。','检查仅覆盖初始渲染；不自动点击提交、删除等业务操作。','溢出和控件标签为启发式提示，不能替代完整可访问性或业务验收。']};
try{for(const size of [{name:'desktop',width:1440,height:900},{name:'mobile',width:390,height:844}]){
 const context=await browser.newContext({viewport:{width:size.width,height:size.height},acceptDownloads:false,serviceWorkers:'block'});
 await context.route('**/*',route=>{report.blockedRequests.push(route.request().url().split('?')[0].slice(0,160));return route.abort();});
 const page=await context.newPage();page.setDefaultTimeout(10000);
 page.on('pageerror',e=>report.runtimeErrors.push(e.message.slice(0,1000)));
 await page.exposeFunction('__reportPreviewError',message=>report.runtimeErrors.push(String(message).slice(0,1000)));
 await page.setContent('<html><body style="margin:0"><iframe title="检查预览" sandbox="allow-scripts" style="display:block;width:100vw;height:100vh;border:0"></iframe><script>addEventListener("message",e=>{if(e.source===document.querySelector("iframe").contentWindow&&e.data?.type==="preview-error")window.__reportPreviewError(e.data.message)})</script></body></html>');
 await page.locator('iframe').evaluate((el,source)=>el.srcdoc=source,html);
 const frame=page.frames().find(f=>f.parentFrame());await frame.waitForSelector('#app',{state:'attached'});await page.waitForTimeout(650);
 const metrics=await frame.evaluate(()=>{
  const root=document.getElementById('app');const visible=el=>{const r=el.getBoundingClientRect();const s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
  const controls=[...document.querySelectorAll('button,input,select,textarea')].filter(visible);
  const unnamed=controls.filter(el=>!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!el.labels?.length&&!el.textContent?.trim()&&!el.getAttribute('placeholder')&&!['hidden','submit','reset'].includes(el.type)).length;
  return {textLength:root?.textContent?.trim().length||0,visibleElements:root?[...root.querySelectorAll('*')].filter(visible).length:0,horizontalOverflow:document.documentElement.scrollWidth>innerWidth+2,scrollWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,unnamedControls:unnamed};
 });
 const screenshot=size.name+'.png';await page.screenshot({path:path.join(dir,screenshot),animations:'disabled',timeout:10000});
 const warnings=[];if(metrics.horizontalOverflow)warnings.push('存在页面级横向溢出，请检查响应式布局');if(metrics.unnamedControls)warnings.push(metrics.unnamedControls+' 个控件缺少可识别标签（启发式）');
 const empty=metrics.visibleElements===0&&metrics.textLength===0;
 report.viewports.push({...size,...metrics,screenshot,warnings,empty});await context.close();
 }
 report.runtimeErrors=[...new Set(report.runtimeErrors)];report.blockedRequests=[...new Set(report.blockedRequests)];
 report.status=report.runtimeErrors.length||report.viewports.some(v=>v.empty)?'failed':report.viewports.some(v=>v.warnings.length)||report.blockedRequests.length?'warnings':'passed';
 await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));
}finally{await browser.close();}

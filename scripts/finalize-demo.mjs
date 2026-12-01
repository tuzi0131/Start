/* The demo build is an IIFE plus the public images. Root-absolute URLs and
 * ES module tags both fail when the folder is opened with a double click, so
 * this rewrites them to relative classic-script references. */
import {readFileSync, writeFileSync} from 'node:fs';

const htmlPath = 'demo/index.html';
const scriptPath = 'demo/start-demo.js';
const html = readFileSync(htmlPath, 'utf8')
  .replaceAll('type="module" ', '')
  .replaceAll('crossorigin ', '')
  .replace('<script src="./start-demo.js"></script>', '<script defer src="./start-demo.js"></script>')
  .replaceAll('href="/', 'href="./')
  .replaceAll('src="/', 'src="./');
const script = readFileSync(scriptPath, 'utf8')
  .replaceAll('"/jf-studio-logo.svg"', '"./jf-studio-logo.svg"')
  .replaceAll('`/jf-studio-logo.svg`', '`./jf-studio-logo.svg`')
  .replaceAll('"/black-hole-silver-master-v1.png"', '"./black-hole-silver-master-v1.png"')
  .replaceAll('`/black-hole-silver-master-v1.png`', '`./black-hole-silver-master-v1.png`')
  .replaceAll('"/images/home-cards/', '"./images/home-cards/')
  .replaceAll('`/images/home-cards/', '`./images/home-cards/');
writeFileSync(htmlPath, html);
writeFileSync(scriptPath, script);
const leftover = ['"/images/home-cards/', '`/images/home-cards/', '"/black-hole-silver', '`/black-hole-silver', '"/jf-studio-logo.svg"', '`/jf-studio-logo.svg`'];
if (html.includes('type="module"') || leftover.some(item => script.includes(item))) {
  throw Error('演示页仍有不能离线打开的引用');
}

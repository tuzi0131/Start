import fs from 'node:fs/promises';
import {generate} from '../server/agent.mjs';
const result=await generate({prompt:'制作简单的客户管理页面：标题为客户管理验证，三个示例客户，使用 Semi Table、Input 和 Button，支持按名字搜索。用中文。保持代码简洁。',onStage:console.log});
await fs.writeFile('data/smoke-result.json',JSON.stringify(result));
console.log(JSON.stringify({title:result.title,codeBytes:result.code.length,htmlBytes:result.html.length,assumptions:result.assumptions}));

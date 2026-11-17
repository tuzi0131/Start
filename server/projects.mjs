import fs from 'node:fs/promises';
import path from 'node:path';

/** Version files are named by project id, so a task group is one or more of them.
 * A group id is either a uuid or a taskId such as "group-1", so allow letters too
 * while still rejecting anything that could escape the data directory. */
const idPattern=/^[A-Za-z0-9_-]{1,64}$/;
const filePattern=/^[a-f0-9-]+\.json$/;

function fail(status,message){const error=new Error(message);error.status=status;throw error;}
const taskKey=(project)=>project?.taskId||project?.id;

/** Removes every version of one generated task and leaves other tasks alone. */
export async function removeTaskGroup(dir,id){
  if(typeof id!=='string'||!idPattern.test(id)||id.includes('..'))fail(400,'无效的任务');
  const files=(await fs.readdir(dir)).filter(name=>filePattern.test(name));
  const doomed=[];
  for(const name of files){
    let project;
    try{project=JSON.parse(await fs.readFile(path.join(dir,name),'utf8'));}
    catch{continue;}
    if(taskKey(project)===id)doomed.push(name);
  }
  if(!doomed.length)fail(404,'任务不存在或已被删除');
  for(const name of doomed)await fs.rm(path.join(dir,name),{force:true});
  return {id,removed:doomed.length};
}

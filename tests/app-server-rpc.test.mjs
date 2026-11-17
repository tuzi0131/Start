import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {startAppServer} from '../server/codex-app-server.mjs';

test('a stalled JSON-RPC request times out and the next request still runs',async()=>{
  const server=startAppServer([],{},path.resolve('tests/fixtures/stall-once-app-server.mjs'));
  await assert.rejects(server.request('initialize',{},40),/请求超时：initialize/);
  assert.deepEqual(await server.request('initialize',{},1000),{ok:true});
  await server.close();
});

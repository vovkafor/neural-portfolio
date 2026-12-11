import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {MeshoptEncoder as enc} from 'meshoptimizer'
await enc.ready
const raw=execFileSync('python3',['tools/surface.py'],{maxBuffer:8e6})
const nv=raw.readUInt32LE(0),ni=raw.readUInt32LE(4)
const v=enc.encodeVertexBuffer(raw.subarray(8,8+nv*8),nv,8)
const f=enc.encodeIndexBuffer(raw.subarray(8+nv*8),ni,4)
writeFileSync('dist/assets/cortex.mesh',Buffer.concat([new Uint8Array(new Uint32Array([nv,ni,v.length]).buffer),v,f]))
console.log({vertices:nv,triangles:ni/3,bytes:v.length+f.length})

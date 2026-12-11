import {build} from 'esbuild'
import {copyFileSync,mkdirSync,existsSync} from 'node:fs'
mkdirSync('dist/vendor',{recursive:true})
const entries={
 core:"export {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js';export {BufferGeometry,BufferAttribute,Vector3,Matrix4,OrthographicCamera,Euler} from 'three';export {MeshoptDecoder} from 'meshoptimizer';export {gsap} from 'gsap';export {ScrollTrigger} from 'gsap/ScrollTrigger';export {default as Lenis} from 'lenis'",
 llm:"export {CreateMLCEngine} from '@mlc-ai/web-llm'",

}
for(const [name,contents] of Object.entries(entries))await build({stdin:{contents,resolveDir:process.cwd()},outfile:'dist/vendor/'+name+'.js',bundle:true,format:'esm',platform:'browser',minify:true,legalComments:'eof',external:['node:*']})
for(const file of ['basis_transcoder.js','basis_transcoder.wasm'])copyFileSync('node_modules/three/examples/jsm/libs/basis/'+file,'dist/vendor/'+file)
for(const lib of ['three','meshoptimizer','lenis','gsap','@mlc-ai/web-llm']){
 const path=['LICENSE','LICENSE.md','LICENSE.txt','LICENSE.TXT','LICENSE.MD','LICENSE.md.txt','LICENSE.txt.md','LICENSE.rst','LICENSE.md'].map(f=>'node_modules/'+lib+'/'+f).find(existsSync)
 if(path)copyFileSync(path,'dist/vendor/'+lib.split('/').pop()+'.LICENSE.txt')
}

await build({entryPoints:['tools/scene.js'],outfile:'dist/vendor/scene.js',bundle:true,format:'esm',minify:true,legalComments:'eof'})

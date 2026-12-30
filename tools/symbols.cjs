// Focus on names that will be unbound in a browser. A plain esbuild
// bundle intentionally leaves external browser globals in place.
const fs=require('node:fs'),path=require('node:path')
let ts
try{ts=require('typescript')}catch{ts=require('../work/compiler/typescript.js')}
const options={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,allowJs:true,checkJs:true,noEmit:true,skipLibCheck:true,noImplicitAny:false,types:[]}
const p=ts.createProgram(['src/main.js'],options)
const files=p.getSourceFiles().filter(f=>f.fileName.replace(/\\/g,'/').match(/(^|\/)src\/[^/]+\.js$/)&&!path.basename(f.fileName).startsWith('data_'))
let count=0,issues=[]
const histogram={}
for(let f of files){
 for(let q of p.getSemanticDiagnostics(f)){
  const loc=f.getLineAndCharacterOfPosition(q.start)
  const s=path.basename(f.fileName)+':'+(loc.line+1)+':'+(loc.character+1)+' TS'+q.code+' '+ts.flattenDiagnosticMessageText(q.messageText,' ')
  histogram[q.code]=(histogram[q.code]||0)+1
  issues.push(s)
  if([2304,2448,2454,2525,2552,2554,2724,6133,2364,2449,2305,7027].includes(q.code)){console.log(s);count++}
 }
}
fs.mkdirSync('work',{recursive:true})
fs.writeFileSync('work/symbols.log',issues.join('\n'))
console.log(files.length,'modules;',count,'name and arity diagnostics;',histogram)
if(count>0)process.exitCode=1

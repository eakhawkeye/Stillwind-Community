'use strict'
// Maintainer action only. Read canonical bytes at a reviewed, full Git revision.
// Never recurse into an installed copy or include machine-specific tool files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const sha=data=>crypto.createHash('sha256').update(data).digest('hex')
const repo=path.dirname(__dirname),root='.agents/skills/stillwind'
const git=(...args)=>execFileSync('git',args,{cwd:repo,windowsHide:true,maxBuffer:1024*1024})
function describe(commit){
 if(!/^[0-9a-f]{40}$/.test(commit)||git('rev-parse','--verify',commit+'^{commit}').toString().trim()!==commit)
  throw Error('Supply a full reviewed commit')
 const files=git('ls-tree','-r','-z',commit+':'+root).toString().split('\0').filter(Boolean).map(line=>{
  const match=/^100644 blob ([a-f0-9]{40})\t([-a-zA-Z0-9_./]+)$/.exec(line)
  if(!match)throw Error('Unexpected Git entry or mode')
  const [,id,name]=match
  if(!/^(?:SKILL\.md|agents\/openai\.yaml|assets\/[\w-]+\.(?:js|html|glsl)|references\/[\w-]+\.md|scripts\/[\w-]+\.cjs|scripts\/export-tools\/(?:\.gitignore|ExportJob\.cs|package(?:-lock)?\.json))$/.test(name))
   throw Error('Review the file list before changing distribution contents: '+name)
  const bytes=git('cat-file','blob',id)
  if(bytes.includes(0)||bytes.includes(13)||bytes.length===0)throw Error('Expected nonempty LF text: '+name)
  return {path:name,bytes:bytes.length,sha256:sha(bytes)}
 })
 if(files.length<30||files.length>128)throw Error('Review distribution inventory')
 return {format:1,version:'1.0.0',repository:'eakhawkeye/Stillwind-Community',commit,root,policy:'sw-html-1',
  compatibility:'Windows x64 1.8.4 development checker. External HTML playback disabled in the standard build.',
  verifierSha256:sha(git('show',commit+':creator/verify.cjs')),files}
}
if(require.main===module){
 const [commit,dest,...rest]=process.argv.slice(2)
 if(!dest||rest.length)throw Error('Usage: node creator/make-manifest.cjs FULL_COMMIT NEW_MANIFEST')
 const manifest=describe(commit),bytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n')
 fs.writeFileSync(dest,bytes,{flag:'wx'})
 console.log('Creator kit '+manifest.version+' / '+manifest.files.length+' files / '+commit)
 console.log('Manifest SHA-256 '+sha(bytes))
 console.log('Verifier SHA-256 '+manifest.verifierSha256)
}
module.exports={describe}

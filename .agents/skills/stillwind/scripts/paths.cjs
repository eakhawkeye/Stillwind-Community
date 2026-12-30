'use strict'
// Resolve local scene assets once against the manifest directory, including symlinks.
const fs=require('node:fs'),path=require('node:path')
module.exports=manifest=>{
 const root=fs.realpathSync(path.dirname(manifest))
 return name=>{
   if(typeof name!=='string'||!name||/^[\\/]|:/.test(name)||name.split(/[\\/]/).includes('..'))
     throw Error('Use relative paths within the manifest directory')
   const file=fs.realpathSync(path.join(root,name)),rel=path.relative(root,file)
   if(path.isAbsolute(rel)||rel.startsWith('..'+path.sep)||!fs.statSync(file).isFile())
     throw Error('Use local files within the manifest directory')
   return file
 }
}

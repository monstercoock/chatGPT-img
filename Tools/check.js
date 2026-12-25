const {read}=require('./png')
const [source,target,protectedFile]=process.argv.slice(2)
if(!target) throw Error('node Tools/check.js original.png result.png [protect.png]')
const a=read(source),t=read(target),m=protectedFile&&read(protectedFile)
for(const p of [t,m]) if(p && (a.w!==p.w||a.h!==p.h)) throw Error('Размеры не совпадают')
let black=0,lost=0,added=0,changed=0
for(let i=0;i<a.b.length;i+=3){
  const wasBlack=!(a.b[i]|a.b[i+1]|a.b[i+2])
  const nowBlack=!(t.b[i]|t.b[i+1]|t.b[i+2])
  if(wasBlack) black++
  if(wasBlack&&!nowBlack) lost++
  if(!wasBlack&&nowBlack) added++
  if(m&&m.b[i]>=128&&(a.b[i]!==t.b[i]||a.b[i+1]!==t.b[i+1]||a.b[i+2]!==t.b[i+2])) changed++
}
console.log(a.w+' × '+a.h,'| Исходных чёрных:',black,'| Потеряно:',lost,'| Добавлено:',added)
console.log(m?'Изменений в защищённых областях: '+changed:'Маска не указана. Текст не проверен.')
if(lost||added||changed) process.exitCode=1

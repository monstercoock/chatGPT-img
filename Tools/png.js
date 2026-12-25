const fs = require('node:fs')
const z = require('node:zlib')
const signature = Buffer.from('89504e470d0a1a0a','hex')
function read(path) {
  const file = fs.readFileSync(path)
  if (!file.subarray(0,8).equals(signature)) throw Error('Нужен PNG: '+path)
  const w=file.readUInt32BE(16), h=file.readUInt32BE(20)
  const channels = {0:1,2:3,4:2,6:4}[file[25]]
  if (!channels || file[24]!==8 || file[28]!==0 || !w || !h || w*h>24000000)
    throw Error('Нужен 8-битный PNG без чересстрочной развёртки, до 24 Мп')
  const data=[]
  for(let p=8;p<file.length;) {
    const len=file.readUInt32BE(p), end=p+8+len
    if(end+4>file.length || z.crc32(file.subarray(p+4,end))!==file.readUInt32BE(end)) throw Error('PNG повреждён')
    const type=file.toString('ascii',p+4,p+8)
    if(type==='IDAT') data.push(file.subarray(p+8,end))
    if(type==='tRNS'||type==='acTL') throw Error('Экспортируй непрозрачный статичный PNG')
    p=end+4
  }
  const stride=w*channels, size=(stride+1)*h
  const d=z.inflateSync(Buffer.concat(data),{maxOutputLength:size})
  if(d.length!==size) throw Error('Неверная длина PNG')
  const raw=Buffer.alloc(w*h*channels)
  let pos=0, j=0
  for(let y=0;y<h;y++){
    const filter=d[pos++]
    if(filter>4) throw Error('Ошибка фильтра PNG')
    for(let x=0;x<stride;x++){
      const a=x>=channels?raw[j-channels]:0, b=raw[j-stride]||0, c=x>=channels?raw[j-stride-channels]||0:0
      const p=a+b-c, u=Math.abs(p-a), v=Math.abs(p-b), r=Math.abs(p-c)
      const paeth=u<=v&&u<=r?a:v<=r?b:c
      raw[j++]=d[pos++]+[0,a,b,(a+b)>>1,paeth][filter]
    }
  }
  if(channels===3) return {w,h,b:raw}
  const b=Buffer.alloc(w*h*3)
  for(let i=0;i<w*h;i++){
    const k=i*channels
    if(channels%2===0 && raw[k+channels-1]!==255) throw Error('Сначала сведи прозрачность на белом фоне в рабочей копии')
    for(let l=0;l<3;l++) b[3*i+l]=raw[k+(channels<3?0:l)]
  }
  return {w,h,b}
}
function save(path,w,h,b){
  function chunk(t,d){
    const a=Buffer.alloc(12+d.length)
    a.writeUInt32BE(d.length)
    a.write(t,4)
    d.copy(a,8)
    a.writeUInt32BE(z.crc32(a.subarray(4,-4)),a.length-4)
    return a
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(w)
  header.writeUInt32BE(h,4)
  header[8]=8
  header[9]=2
  const d=Buffer.alloc((3*w+1)*h)
  for(let i=0;i<h;i++) b.copy(d,i*(3*w+1)+1,i*3*w,(i+1)*3*w)
  fs.writeFileSync(path,Buffer.concat([signature,chunk('IHDR',header),chunk('IDAT',z.deflateSync(d)),chunk('IEND',Buffer.alloc(0))]),{flag:'wx'})
}
module.exports={read,save}

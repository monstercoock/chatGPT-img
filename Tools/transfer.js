// Align the colour draft to the original with a local high-pass correlation field.
const {read,save}=require('./png')
const [source,draft,target,protectedFile]=process.argv.slice(2)
if(!target) throw Error('node Tools/transfer.js original.png draft.png output.png [protect.png]')
const {w,h,b}=read(source),g=read(draft),mask=protectedFile&&read(protectedFile)
if(mask && (mask.w!==w||mask.h!==h)) throw Error('Размер маски отличается от оригинала')
if(Math.min(w,h)<80||Math.min(g.w,g.h)<2||Math.abs(w*g.h/(h*g.w)-1)>.035) throw Error('Проверь размер и кадрирование эскиза')
const N=w*h,out=Buffer.from(b),C=new Float32Array(3*N),cl=(x,a,b)=>Math.max(a,Math.min(b,x))
let A=new Float32Array(N),B=new Float32Array(N)
for(let i=0;i<N;i++){
 let x=i%w,y=i/w|0,u=(x+.5)*g.w/w-.5,v=(y+.5)*g.h/h-.5,l=cl(Math.floor(u),0,g.w-2),t=cl(Math.floor(v),0,g.h-2),a=u-l,d=v-t,k=(t*g.w+l)*3
 for(let j=0;j<3;j++,k++)C[3*i+j]=(1-d)*((1-a)*g.b[k]+a*g.b[k+3])+d*((1-a)*g.b[k+3*g.w]+a*g.b[k+3*g.w+3])
 A[i]=b[3*i];B[i]=Math.max(C[i*3],C[i*3+1],C[i*3+2])
}
function blur(a,r){
let p=new Float32Array(N),v=new Float32Array(N)
for(let y=0;y<h;y++){let s=0;for(let x=-r;x<w;x++){let i=y*w+x;if(x+r<w)s+=a[i+r];if(x>r)s-=a[i-r-1];if(x>=0)p[i]=s/(Math.min(w-1,x+r)-Math.max(0,x-r)+1)}}
for(let x=0;x<w;x++){let s=0;for(let y=-r;y<h;y++){let i=y*w+x;if(y+r<h)s+=p[i+r*w];if(y>r)s-=p[i-(r+1)*w];if(y>=0)v[i]=s/(Math.min(h-1,y+r)-Math.max(0,y-r)+1)}}
return v}
function hp(a){let x=blur(a,1),y=blur(a,7);return x.map((t,i)=>t-y[i])}
let aa=hp(A),bb=hp(B),S=12,W=Math.ceil(w/S)+1,H=Math.ceil(h/S)+1,U=new Float32Array(W*H),V=U.slice()
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
let i=y*W+x,base=cl(y*S,34,h-35)*w+cl(x*S,34,w-35),best=-1000
function test(dx,dy){let s=0,t=0,m=dx+dy*w
for(let j=-21;j<=21;j+=3)for(let l=base+j*w-21;l<=base+j*w+21;l+=3){let k=bb[l+m];s+=aa[l]*k;t+=k*k}
let v=s/Math.sqrt(5000+t)-1.6*(dx*dx+dy*dy)
if(v>best){best=v;U[i]=dx;V[i]=dy}}
for(let j=-8;j<=8;j+=2)for(let l=-8;l<=8;l+=2)test(l,j)
let u=U[i],v=V[i];for(let j=v-1;j<=v+1;j++)for(let l=u-1;l<=u+1;l++)test(l,j)
}
function field(a,x,y){let k=(y/S|0)*W+(x/S|0),u=x%S/S,v=y%S/S;return (1-v)*(a[k]*(1-u)+a[k+1]*u)+v*(a[k+W]*(1-u)+a[k+W+1]*u)}
// Pick up nearby colour while suppressing dark redraws from the draft.
const samples=[]
for(let u=-5;u<=5;u++)for(let v=-5;v<=5;v++){
  const d=u*u+v*v
  if(d<=25)samples.push([v*w+u,Math.exp(-d/9)])
}
for(let i=0;i<N;i++){
  if((mask&&mask.b[3*i]>=128)||!(b[3*i]|b[3*i+1]|b[3*i+2])) continue
  const x=i%w,y=i/w|0
  const k=cl(Math.round(x+field(U,x,y)),5,w-6)+w*cl(Math.round(y+field(V,x,y)),5,h-6)
  let r=0,f=0,z=0,s=0
  for(const [off,weight] of samples){
    const m=k+off,l=B[m]+9,q=weight*l*l*l*l
    s+=q
    r+=q*C[3*m]
    f+=q*C[3*m+1]
    z+=q*C[3*m+2]
  }
  const rgb=[r/s,f/s,z/s],ma=Math.max(...rgb)
  const factor=ma<105?Math.min(2.1,1+(105-ma)/75):1
  for(let j=0;j<3;j++){
    const p=3*i+j
    if(b[p]) out[p]=Math.max(1,Math.round(b[p]*cl(rgb[j]*factor/255,0,1)))
  }
}
save(target,w,h,out)

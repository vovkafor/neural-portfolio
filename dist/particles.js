import {similarities} from './knowledge.js'
// Orthogonal iteration gives three axes of the centered project similarity matrix.
export function embedding(){
 const n=similarities.length,mean=similarities.map(row=>row.reduce((a,b)=>a+b,0)/n),avg=mean.reduce((a,b)=>a+b,0)/n
 const gram=similarities.map((row,i)=>row.map((v,j)=>v-mean[i]-mean[j]+avg))
 const axes=[]
 for(let k=0;k<3;k++){
  let v=gram.map((_,i)=>Math.sin((i+1)*(k+1)))
  for(let it=0;it<32;it++){
   v=gram.map(row=>row.reduce((s,x,i)=>s+x*v[i],0))
   for(const a of axes){const d=a.reduce((s,x,i)=>s+x*v[i],0);v=v.map((x,i)=>x-d*a[i])}
   const size=Math.hypot(...v)||1;v=v.map(x=>x/size)
  }
  axes.push(v)
 }
 return gram.map((_,i)=>axes.map(a=>a[i]))
}
export function symbol(name){
 const c=document.createElement('canvas');c.width=400;c.height=300
 const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle=g.strokeStyle='#fff';g.lineWidth=15;g.lineJoin='round'
 if(name==='mail'){
  g.strokeRect(62,58,276,184);g.stroke(new Path2D('M63 62 L200 167 L337 62 M63 240 L159 138 M337 240 L241 138'))
 }else if(name==='github'){
  g.translate(80,30);g.scale(10,10)
  g.fill(new Path2D('M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.06c-3.06.67-3.71-1.3-3.71-1.3-.5-1.28-1.22-1.62-1.22-1.62-1-.68.08-.67.08-.67 1.1.08 1.68 1.14 1.68 1.14.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.48-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.92 0 0 .93-.3 3.03 1.13a10.5 10.5 0 0 1 5.52 0c2.1-1.43 3.02-1.13 3.02-1.13.61 1.52.23 2.64.12 2.92.7.77 1.13 1.75 1.13 2.95 0 4.23-2.58 5.16-5.03 5.43.4.35.75 1.02.75 2.05v3.03c0 .29.2.64.76.53A11 11 0 0 0 12 1Z'))
 }else{
  g.font='900 250px Arial';g.textAlign='center';g.fillText(name==='linkedin'?'in':name==='cv'?'CV':'VF',200,234)
 }
 const d=g.getImageData(0,0,400,300).data,pts=[]
 for(let i=3;i<d.length;i+=4)if(d[i]>140){const p=(i-3)/4;pts.push([p%400/400-.5,(Math.floor(p/400)-150)/400])}
 return pts
}

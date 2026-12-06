// Coordinates traced from BioNova's existing mark (src/assets/logo.png).
export const logoVertices = [[-.4,-.3],[-.4,.39],[-.16,-.37],[-.17,.39],[-.14,.01],[.17,-.19],[.17,-.01],[.2,.39],[.4,.31],[.4,-.49]] as const
export const logoEdges = [[0,1],[0,2],[0,4],[0,6],[1,4],[1,3],[1,2],[2,6],[3,4],[4,6],[4,7],[4,8],[5,6],[5,9],[6,9],[6,8],[7,8],[7,9],[8,9]] as const
export function logoParticles(count=176){
  const star=Array.from({length:9},(_,i)=>{const a=-Math.PI/2+i*Math.PI/4,r=i%2?.035:.13;return [.4+Math.cos(a)*r,-.55+Math.sin(a)*r]})
  const segments=[...logoEdges.map(([a,b])=>[logoVertices[a],logoVertices[b]]),...star.slice(0,-1).map((p,i)=>[p,star[i+1]])]
  const lengths=segments.map(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1])),total=lengths.reduce((a,b)=>a+b,0)
  // Reserve both endpoints of every segment so even short edges meet at nodes.
  const remaining=Math.max(0,Math.floor(count)-segments.length*2)
  const shares=lengths.map(length=>remaining*length/total)
  const allocation=shares.map(share=>2+Math.floor(share))
  const order=shares.map((share,index)=>({index,fraction:share-Math.floor(share)})).sort((a,b)=>b.fraction-a.fraction)
  const extras=remaining-shares.reduce((sum,share)=>sum+Math.floor(share),0)
  for(let i=0;i<extras;i++)allocation[order[i].index]++
  return segments.flatMap(([a,b],group)=>Array.from({length:allocation[group]},(_,i)=>{
    const t=i/(allocation[group]-1)
    return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,group}
  }))
}

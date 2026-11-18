import React, {useEffect,useRef} from 'react'
import {colors} from './data'

// The same isotropic metric projection drives field markings, data and hit testing.
export function project([x,y]) { return [38-y,57-x] }
export default function Pitch({clip, cursor, options, onPlayer, activeLine}) {
  const canvas=useRef(null)
  const index=Math.round(cursor*(clip.frames.length-1))
  useEffect(()=>{
    const node=canvas.current
    function draw() {
      const width=Math.round(node.clientWidth*devicePixelRatio)
      if (!width) return
      node.width=width
      node.height=Math.round(width*114/76)
      const g=node.getContext('2d')
      g.setTransform(width/76,0,0,width/76,0,0)
      const [length,w]=clip.size
      const x=38-w/2, y=57-length/2
      g.fillStyle='#f3f5ee'; g.fillRect(x,y,w,length)
      g.strokeStyle='#b5bfae'; g.lineWidth=.19
      g.strokeRect(x,y,w,length)
      function stroke(points) {
        if (!points.length) return
        g.beginPath()
        points.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b))
        g.stroke()
      }
      stroke([[x,57],[x+w,57]])
      function circle(a,b,r,fill=false) {
        g.beginPath(); g.arc(a,b,r,0,2*Math.PI); fill?g.fill():g.stroke()
      }
      circle(38,57,9.15)
      for (const dir of [1,-1]) {
        const edge=57-dir*length/2
        for (const [box,depth] of [[40.32,16.5],[18.32,5.5],[7.32,-1.4]]) {
          g.strokeRect(38-box/2,edge,box,dir*depth)
        }
        g.fillStyle='#b5bfae'; circle(38,edge+dir*11,.25,true)
      }
      const paint=colors(options.count), groups=clip.lines[options.count]
      const stride=options.interval
      function formation(n,current) {
        const frame=clip.frames[n]
        groups.forEach((group,k)=>{
          const points=group.map(i=>frame.p[i]).filter(Boolean).sort((a,b)=>b[1]-a[1]).map(project)
          g.globalAlpha=(activeLine!=null && activeLine!==k?.20:1)*(current?1:.5*Math.exp(-(index-n)/50*options.decay))
          g.strokeStyle=paint[k]; g.lineWidth=current?.62:.35; g.lineJoin='round'; stroke(points)
        })
      }
      for(let n=Math.max(0,index%stride);n<index;n+=stride) formation(n,false)
      formation(index,true)
      g.globalAlpha=1
      const f=clip.frames[index]
      if(options.players) f.p.forEach((p,i)=>{
        if(!p || (!clip.players[i].own && options.opponent==='Hide')) return
        const [a,b]=project(p), k=groups.findIndex(group=>group.includes(i))
        g.fillStyle=clip.players[i].own?(paint[k]||'#394a43'):'#aeb4a9'
        g.globalAlpha=clip.players[i].own?1:.55
        circle(a,b,clip.players[i].own?.90:.63,true)
        if(f.det && f.det[i]===false) {
          g.fillStyle='#f3f5ee'; circle(a,b,.47,true)
        }
      })
      g.globalAlpha=1
      if(f.b && options.ball) {
        const [a,b]=project(f.b)
        g.fillStyle='#202c25'; g.strokeStyle='white'; g.lineWidth=.34
        circle(a,b,.78,true); circle(a,b,.78)
      }
    }
    const observer=new ResizeObserver(draw)
    observer.observe(node); draw()
    return ()=>observer.disconnect()
  },[clip,index,options,activeLine])
  function pick(e) {
    if(!onPlayer || !options.players) return
    const box=canvas.current.getBoundingClientRect()
    const a=(e.clientX-box.left)*76/box.width, b=(e.clientY-box.top)*114/box.height
    let nearest=null, distance=2.5
    clip.frames[index].p.forEach((p,i)=>{
      if(!p || (!clip.players[i].own && options.opponent==='Hide')) return
      const [x,y]=project(p), d=Math.hypot(a-x,b-y)
      if(d<distance) {nearest=i;distance=d}
    })
    if(nearest!==null) onPlayer(nearest)
  }
  return <canvas ref={canvas} className="pitch" aria-label={clip.team+' attacking upward'} onClick={pick}/>
}


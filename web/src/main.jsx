import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import {catalog,readClip,clock,colors,lineNames} from './data'
import Pitch from './Pitch'
import Metrics from './Metrics'
import {Timeline,StateReadout} from './Timeline'
import './style.css'

function useClip(id) {
  const [state,set]=useState({})
  useEffect(()=>{
    const controller=new AbortController()
    readClip(id,controller.signal).then(clip=>set({id,clip})).catch(e=>{
      if(!controller.signal.aborted) set({id,error:e.message})
    })
    return ()=>controller.abort()
  },[id])
  return state.id===id?state:{}
}

function App(){
  const [ids,setIds]=useState(catalog.slice(0,2).map(c=>c.id)), [dual,setDual]=useState(true)
  const [cursor,setCursor]=useState(1), [options,setOptions]=useState({interval:7,count:3,decay:1.5,players:true,ball:true,opponent:'Fade'})
  const [activeLine,setActiveLine]=useState(null)
  const states=[useClip(ids[0]),useClip(ids[1])]
  const visible=dual?2:1, rows=catalog.filter(c=>c.source===catalog.find(c=>c.id===ids[0]).source)
  function patch(key,value){setOptions(old=>({...old,[key]:value}))}
  return <main>
    <header><div className="brand"><span className="mark" aria-hidden="true">≋</span> Phase Line</div>
    <div className="layout" aria-label="Pitch layout">{[1,2].map(n=><button key={n} aria-pressed={n===visible} onClick={()=>setDual(n===2)}>{n} {n===1?'pitch':'pitches'}</button>)}</div></header>
    <section className="title"><h1>Phase comparison</h1><label>Source <select value={rows[0].source} onChange={e=>setIds(catalog.filter(c=>c.source===e.target.value).slice(0,2).map(c=>c.id))}>{[...new Set(catalog.map(c=>c.source))].map(s=><option key={s}>{s}</option>)}</select></label></section>
    <div className={'selectors grid '+(!dual?'single':'')}>{ids.slice(0,visible).map((id,i)=><label key={i}><b>{i?'B':'A'}</b> Clip <select aria-label={'Clip '+(i?'B':'A')} value={id} onChange={e=>setIds(ids.map((v,j)=>j===i?e.target.value:v))}>{rows.map(c=><option value={c.id} key={c.id}>{c.match} · H{c.half} {clock(c.start)} · {c.label}</option>)}</select></label>)}</div>
    <Timeline clips={states.slice(0,visible).map(s=>s.clip)} {...{cursor,setCursor}}/>
    <div className="legend">{lineNames(options.count).map((s,i)=><button key={s} aria-pressed={activeLine===i} onClick={()=>setActiveLine(activeLine===i?null:i)}><i style={{background:colors(options.count)[i]}}/>{s}</button>)}</div>
    <div className={'grid '+(!dual?'single':'')}>{states.slice(0,visible).map(({clip,error},i)=><article key={i}>{clip?<><div className="sectionhead"><div><small>{i?'B':'A'} / {clip.match}</small><h2>{clip.team} · {clip.label}</h2></div><output>H{clip.half} {clock(clip.start+cursor*clip.duration)}</output></div><StateReadout {...{clip,cursor}}/><div className="direction">↑ Attack</div><Pitch {...{clip,cursor,options,activeLine}}/><Metrics {...{clip,cursor,options,activeLine,setCursor}}/><footer>{clip.source==='Metrica'?'Metrica Sports · anonymous tracking':clip.source==='SkillCorner'?'SkillCorner · broadcast extrapolation · hollow = is_detected false':'IDSSE · official optical tracking · DFL · CC BY 4.0'} <span>{clip.duration.toFixed(1)} s</span></footer></>:<p>{error||'Loading clip…'}</p>}</article>)}</div>
    <section className="controls"><strong>Exposure</strong><label>Spacing <input type="range" aria-label="Exposure spacing" min="1" max="16" value={options.interval} onChange={e=>patch('interval',+e.target.value)}/></label></section>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>)


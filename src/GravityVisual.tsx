import {useEffect,useRef} from 'react';

/** The home-only black hole owns its render loop, observers and WebGL resources. */
export function GravityVisual(){
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let cancelled=false,dispose:(()=>void)|undefined;
    import('./black-hole-renderer.js').then(({mountBlackHole})=>{
      if(!cancelled&&root.current)dispose=mountBlackHole(root.current);
    }).catch(()=>{/* Keep the original still visible if the renderer cannot load. */});
    return()=>{cancelled=true;dispose?.();};
  },[]);
  return <div className="black-hole-hero" ref={root}>
    <div className="black-hole-scene" data-mode="still" aria-hidden="true">
      <img className="black-hole-still" src="./black-hole-silver-master-v1.png" alt="" width="2172" height="724" fetchPriority="high"/>
      <canvas className="black-hole-canvas"/>
    </div>
  </div>;
}

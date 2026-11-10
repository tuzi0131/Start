import {ThinkingOrb,type OrbSize,type OrbState} from 'thinking-orbs';

type Props={label?:string;state?:OrbState;size?:OrbSize};

export function ThinkingStatus({label='思考中…',state='composing',size=20}:Props){
  return <div className="thinking-status">
    <ThinkingOrb state={state} size={size} theme="dark" aria-hidden/>
    <span>{label}</span>
  </div>;
}

export function ThinkingMark({label,state='composing',size=64}:{label:string;state?:OrbState;size?:OrbSize}){
  return <div className="thinking-orb-hero"><ThinkingOrb state={state} size={size} theme="dark" aria-label={label}/></div>;
}

// Ordered input edges are shared by keyboard, touch and standard controllers.
export const INPUT_MAPS=[
  {up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',light:'KeyF',heavy:'KeyG',guard:'KeyE',dodge:'Space',special:'KeyH',revive:'KeyR'},
  {up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',light:'KeyJ',heavy:'KeyK',guard:'KeyU',dodge:'ShiftRight',special:'KeyL',revive:'Enter'},
];
const clamp=n=>Math.max(-1,Math.min(1,n));
export class CombatInputs {
  constructor(){this.keys=new Set();this.queues=[[],[]];this.pads=new Map();this.pause=false;}
  press(code){
    if(this.keys.has(code))return;this.keys.add(code);
    INPUT_MAPS.forEach((map,i)=>{const action=Object.keys(map).find(action=>map[action]===code);if(action){this.queues[i].push(action);this.queues[i]=this.queues[i].slice(-24);}});
  }
  release(code){this.keys.delete(code);}
  clear(){this.keys.clear();this.queues=[[],[]];}
  poll(connected=[]) {
    const pads=connected.filter(pad=>pad?.connected);this.pause=false;
    const inputs=INPUT_MAPS.map((map,i)=>{
      const tokens=this.queues[i].splice(0),keys=this.keys;
      const input={x:Number(keys.has(map.right))-Number(keys.has(map.left)),z:Number(keys.has(map.down))-Number(keys.has(map.up)),guard:keys.has(map.guard),revive:keys.has(map.revive),tokens};
      const pad=pads[i];
      if(pad){
        const before=this.pads.get(pad.index)||{buttons:[],axis:null},buttons=pad.buttons.map(button=>!!button.pressed),edge=n=>buttons[n]&&!before.buttons[n];
        const axis=n=>Math.abs(pad.axes[n]||0)>.2?pad.axes[n]:0;
        const x=clamp(axis(0)+Number(!!buttons[15])-Number(!!buttons[14])),z=clamp(axis(1)+Number(!!buttons[13])-Number(!!buttons[12]));
        const magnitude=Math.max(Math.abs(x),Math.abs(z));
        const direction=magnitude>=.5?(Math.abs(z)>Math.abs(x)?z<0?'up':'down':x<0?'left':'right'):magnitude<.25?null:before.axis;
        if(edge(4))tokens.push('guard');
        if(direction&&direction!==before.axis)tokens.push(direction);
        for(const [action,indices] of [['light',[2]],['heavy',[3]],['special',[1,7]],['dodge',[0,6]]])if(indices.some(edge))tokens.push(action);
        input.x=clamp(input.x+x);input.z=clamp(input.z+z);input.guard ||= !!buttons[4];input.revive ||= !!buttons[5];
        this.pause ||= edge(9);this.pads.set(pad.index,{buttons,axis:direction});
      }
      for(const action of ['light','heavy','special','dodge'])input[action]=tokens.includes(action);
      return input;
    });
    for(const id of this.pads.keys())if(!pads.some(pad=>pad.index===id))this.pads.delete(id);
    return inputs;
  }
}
export function mergeBufferedInput(previous,current) {
  if(!previous)return current;
  const input={...current,tokens:[...previous.tokens,...current.tokens].slice(-24)};
  for(const action of ['light','heavy','special','dodge'])input[action] ||= previous[action];
  return input;
}

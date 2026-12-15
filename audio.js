// Small procedural soundtrack and impact palette; no external audio downloads.
export class StreetAudio {
  constructor() { this.enabled=true; this.context=null; this.beat=0; this.nextBeat=0; }
  unlock() {
    if (!this.context) {
      const Context=window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.context=new Context();
      this.master=this.context.createGain(); this.master.gain.value=.28;
      this.master.connect(this.context.destination);
      const length=this.context.sampleRate*.25;
      this.noise=this.context.createBuffer(1,length,this.context.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<length;i++) data[i]=Math.random()*2-1;
    }
    this.context.resume().catch(()=>{});
  }
  toggle() { this.enabled=!this.enabled; if(this.master) this.master.gain.setTargetAtTime(this.enabled?.28:0,this.context.currentTime,.03); return this.enabled; }
  tone(freq,duration=.12,volume=.3,type='sine',end=freq,at=this.context?.currentTime) {
    if(!this.context || !this.enabled) return;
    const osc=this.context.createOscillator(), gain=this.context.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,at); osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),at+duration);
    gain.gain.setValueAtTime(volume,at); gain.gain.exponentialRampToValueAtTime(.001,at+duration);
    osc.connect(gain); gain.connect(this.master); osc.start(at); osc.stop(at+duration+.01);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  hiss(duration=.06,volume=.15,frequency=1600) {
    if(!this.context || !this.enabled) return;
    const at=this.context.currentTime, source=this.context.createBufferSource(), filter=this.context.createBiquadFilter(), gain=this.context.createGain();
    source.buffer=this.noise; filter.type='highpass'; filter.frequency.value=frequency;
    gain.gain.setValueAtTime(volume,at); gain.gain.exponentialRampToValueAtTime(.001,at+duration);
    source.connect(filter);filter.connect(gain);gain.connect(this.master);source.start(at);source.stop(at+duration);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  }
  effect(name) {
    if(name==='hit') { this.tone(140,.13,.7,'sine',38);this.hiss(.065,.35,700); }
    if(name==='heavy' || name==='ko') { this.tone(100,.25,1,'triangle',25);this.hiss(.14,.45,400); }
    if(name==='swing' || name==='dodge') this.hiss(.1,.13,1800);
    if(name==='hurt') {this.tone(85,.2,.6,'sawtooth',32);this.hiss(.08,.2,500);}
    if(name==='heal') {this.tone(440,.2,.3,'sine',880);this.tone(660,.3,.2,'sine',1320);}
    if(name==='special') {this.tone(60,.7,.8,'sawtooth',240);this.hiss(.24,.35,350);}
    if(name==='technique') {this.tone(220,.16,.23,'triangle',660);this.tone(440,.23,.15,'sine',880);}
    if(name==='select') this.tone(550,.05,.12,'triangle',850);
  }
  update(playing) {
    if(!this.context || !this.enabled) return;
    const now=this.context.currentTime;
    if(!playing) {this.nextBeat=now;return;}
    if(now<this.nextBeat) return;
    this.nextBeat=now+60/112/2;
    const step=this.beat++%16;
    if(step%4===0) this.tone(125,.16,.45,'sine',35);
    if(step%4===2) {this.hiss(.1,.14,900);this.tone(180,.08,.1,'triangle',75);}
    this.hiss(.025,step%2?.055:.025,6500);
    const bass=[55,55,65.41,49][Math.floor(step/4)];
    if(step%2===0) this.tone(bass,.2,.15,'triangle',bass);
    if(step===7 || step===15) this.tone(bass*8,.25,.045,'sine',bass*8);
  }
}

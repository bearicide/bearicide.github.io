(() => {
  "use strict";
  const {defaultConfig, normalize, demoChart, applyTypography} = window.BearRhythm;
  const get = id => document.getElementById(id);
  const projectJSON = get("project");
  const project = normalize(projectJSON ? JSON.parse(projectJSON.textContent) : defaultConfig);
  document.title = project.title + " · BEARWAREZ";
  applyTypography(document.querySelector(".game-type"),project.typography);
  document.documentElement.style.setProperty("--accent",project.accent);
  const rgb = project.accent.slice(1).match(/../g).map(channel=>parseInt(channel,16));
  const luminance = rgb.reduce((sum,value,i)=>sum+[.2126,.7152,.0722][i]*(value/255<=.04045?
    value/3294.6:((value/255+.055)/1.055)**2.4),0);
  document.documentElement.style.setProperty("--accent-ink",luminance>.179?"#080e0e":"#ffffff");
  get("title").textContent = project.title;
  get("description").textContent = project.description;
  if (project.cover) {
    get("cover").src = project.cover;
    get("cover").hidden = false;
  }
  const picker = get("tracks"), difficulty = get("difficulty");
  const play = get("play"), listen = get("listen"), next = get("next");
  const stage = get("stage"), pads = get("pads"), feedback = get("judgment");
  const keys = ["a","s","d","f"];
  const tones = ["#feba73","#9cdcd1","#e6b4df","#aab9f6"];
  const bestKey = "bearwarez.rhythm.v1." + project.title.toLowerCase();
  let records;
  try { records = JSON.parse(localStorage.getItem(bestKey)) || {}; } catch { records = {}; }
  if (!records || typeof records !== "object") records = {};
  let audioContext, cache, session, frameId, loading = false;
  const lanes = [], buttons = [];
  const getChart = (track, mode) => track.audio ? track[mode] : demoChart(track,mode==="hard");
  project.tracks.forEach((track,index)=>picker.add(new Option(track.title,String(index))));
  function selectTrack() {
    const track = project.tracks[Number(picker.value)];
    const mode = difficulty.value;
    play.disabled = listen.disabled = !track;
    if (!track) {
      get("track-info").textContent = "Add a track in the Builder to play this project.";
      return;
    }
    const best = records[track.id + "/" + mode];
    get("track-info").textContent = Math.round(track.duration)+" seconds · "+getChart(track,mode).length+" notes";
    get("record").textContent = best ? "Best score "+best.toLocaleString() : "No results yet.";
  }
  picker.onchange = difficulty.onchange = () => {
    get("result").hidden = next.hidden = true;
    selectTrack();
  };
  next.onclick = () => {
    picker.selectedIndex = (picker.selectedIndex+1)%project.tracks.length;
    picker.onchange();
    play.focus();
  };
  keys.forEach((key,index)=>{
    const lane = document.createElement("div"), pad = document.createElement("button");
    lane.className="lane";
    lane.setAttribute("aria-hidden","true");
    lane.style.setProperty("--lane",tones[index]);
    lane.addEventListener("pointerdown", event=>{if(event.button===0) strike(index);});
    stage.insertBefore(lane,feedback);
    lanes.push(lane);
    pad.textContent=key.toUpperCase();
    pad.setAttribute("aria-label","Lane "+(index+1)+", "+key.toUpperCase());
    pad.setAttribute("aria-keyshortcuts",key.toUpperCase());
    pad.style.setProperty("--lane",tones[index]);
    pad.addEventListener("pointerdown", event=>{if(event.button===0) strike(index);});
    pad.addEventListener("click", event=>{if(event.detail===0) strike(index);});
    pads.append(pad);
    buttons.push(pad);
  });
  document.addEventListener("keydown",event=>{
    if (!session || session.listening || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const lane=keys.indexOf(event.key.toLowerCase());
    if(lane>=0){event.preventDefault();strike(lane);}
  });
  function originalTrack(track) {
    const sampleRate=22050;
    const offline = new OfflineAudioContext(2,Math.ceil(track.duration*sampleRate),sampleRate);
    const master=offline.createGain(), compressor=offline.createDynamicsCompressor();
    master.gain.value=.68;
    master.connect(compressor).connect(offline.destination);
    let random=873401;
    const noise=offline.createBuffer(1,Math.floor(sampleRate*.16),sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++){
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      data[i]=(random/2147483648-1)*Math.exp(-i/(sampleRate*.028));
    }
    function voice(type,freq,time,length,level,endFreq=freq) {
      const osc=offline.createOscillator(), gain=offline.createGain();
      osc.type=type;
      osc.frequency.setValueAtTime(freq,time);
      osc.frequency.exponentialRampToValueAtTime(endFreq,time+length*.65);
      gain.gain.setValueAtTime(.0001,time);
      gain.gain.exponentialRampToValueAtTime(level,time+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,time+length);
      osc.connect(gain).connect(master);
      osc.start(time);
      osc.stop(time+length);
    }
    const beat=track.demo?60/104:.6, notes=track.demo?[98,116.54,130.81,155.56]:[82.41,98,110,123.47];
    for(let step=0;step*beat<track.duration-.18;step++){
      const time=step*beat, root=notes[Math.floor(step/4)%4];
      if(step%2===0) voice("sine",83,time,.17,.52,35);
      if(step%4===2){
        const src=offline.createBufferSource(), filter=offline.createBiquadFilter(), gain=offline.createGain();
        filter.type="bandpass"; filter.frequency.value=1700; gain.gain.value=.6;
        src.buffer=noise; src.connect(filter).connect(gain).connect(master);src.start(time);
      }
      voice("triangle",root,time,.27,.14);
      voice("sine",root/2,time,.38,.14);
      const melody=root*[2,2.4,3,4][(step+track.demo)%4];
      voice("triangle",melody,time+.018,.19,.085);
      voice("sine",melody*2,time+beat*.51,.1,.031);
      if(step%4===0){
        voice("sine",root*1.5,time,beat*2.8,.05);
        voice("sine",root*2,time,beat*3.1,.048);
      }
    }
    return offline.startRendering();
  }
  async function loadTrack(track) {
    if(cache?.id===track.id) return cache.buffer;
    const buffer=track.audio ? await audioContext.decodeAudioData(await (await fetch(track.audio)).arrayBuffer()) : await originalTrack(track);
    cache={id:track.id,buffer};
    return buffer;
  }
  async function begin(listening) {
    if(session || loading) return;
    const track=project.tracks[picker.selectedIndex];
    if (!track) return;
    const mode=difficulty.value;
    loading=true;
    picker.disabled=difficulty.disabled=play.disabled=listen.disabled=next.disabled=true;
    get("record").textContent = "Loading "+track.title+"…";
    try {
      audioContext ||= new AudioContext();
      await audioContext.resume();
      const buffer=await loadTrack(track);
      const source=audioContext.createBufferSource();
      source.buffer=buffer;
      source.connect(audioContext.destination);
      const duration=Math.min(track.duration,buffer.duration);
      const notes=getChart(track,mode).filter(([time])=>time<duration-.09).map(([time,lane])=>({time,lane}));
      const start=audioContext.currentTime+.1;
      source.start(start,0,duration);
      session={source,start,duration,track,mode,notes,listening,points:0,streak:0,hits:0,section:-1,judgmentUntil:-1};
      get("now-playing").textContent = track.title+" · "+(listening?"Listen only":mode==="hard"?"Hard":"Standard");
      get("menu").hidden=true;
      get("session").hidden=false;
      get("session").toggleAttribute("data-listen",listening);
      pads.hidden=get("score").hidden=listening;
      lanes.forEach(lane=>lane.hidden=listening);
      feedback.textContent=listening?"":"Ready";
      refreshScore();
      get("end").focus({preventScroll:true});
      window.scrollTo(0,0);
      frameId=requestAnimationFrame(update);
    } catch {
      get("record").textContent="Audio could not start. Check this browser's audio settings or try a supported recording.";
    } finally {
      loading=false;
      picker.disabled=difficulty.disabled=play.disabled=listen.disabled=next.disabled=false;
    }
  }
  function refreshScore(){
    get("score").textContent="Score "+session.points.toLocaleString()+" · Streak "+session.streak;
  }
  function expire(now,windowSize){
    for(const note of session.notes){
      if (note.time>=now-windowSize) break;
      if (note.done) continue;
      note.done=true;
      note.element?.remove();
      session.streak=0;
      refreshScore();
    }
  }
  function strike(lane) {
    if(!session || session.listening) return;
    const pad=buttons[lane];
    pad.classList.add("flash");
    lanes[lane].classList.add("flash");
    clearTimeout(pad.flash);
    pad.flash=setTimeout(()=>{pad.classList.remove("flash");lanes[lane].classList.remove("flash");},95);
    const now=audioContext.currentTime-session.start, windowSize=session.mode==="hard" ? .11 : .175;
    expire(now,windowSize);
    const note=session.notes.find(note=>!note.done && note.lane===lane && Math.abs(note.time-now)<=windowSize);
    if(!note) return;
    note.done=true;
    note.element?.remove();
    session.streak++;
    session.hits++;
    const perfect=Math.abs(note.time-now)<(session.mode==="hard" ? .052 : .082);
    session.points+=(perfect?100:55)+Math.min(10,session.streak-1)*5;
    feedback.textContent=perfect?"Perfect":"Good";
    session.judgmentUntil=now+.31;
    refreshScore();
  }
  function update() {
    if(!session) return;
    const now=audioContext.currentTime-session.start;
    if(now>=session.duration) {finish(true);return;}
    get("progress").value=Math.max(0,now/session.duration);
    const part=Math.min(2,Math.max(0,Math.floor(now/session.duration*3)));
    if(part!==session.section){
      session.section=part;
      get("section").textContent=session.track.sections[part];
    }
    if(!session.listening){
      const travel=session.mode==="hard"?1.07:1.52, windowSize=session.mode==="hard" ? .11 : .175;
      const height=stage.clientHeight;
      expire(now,windowSize);
      if(now>.36 && now>session.judgmentUntil) feedback.textContent="";
      for(const note of session.notes){
        if(note.done) continue;
        if(note.time-now>travel) break;
        if(!note.element){
          note.element=document.createElement("div");
          note.element.className="note";
          lanes[note.lane].append(note.element);
        }
        const y=height*(.79-(note.time-now)/travel*.84)-8.5;
        note.element.style.transform="translateY("+y+"px)";
      }
    }
    frameId=requestAnimationFrame(update);
  }
  function finish(completed){
    if(!session) return;
    const {source,notes,track,mode,listening,points,hits}=session;
    session=null;
    cancelAnimationFrame(frameId);
    source.stop();
    notes.forEach(note=>note.element?.remove());
    get("session").hidden=true;
    get("menu").hidden=false;
    get("result").hidden=!completed||listening;
    next.hidden=!completed||project.tracks.length<2;
    if(completed&&!listening){
      const key=track.id+"/"+mode;
      records[key]=Math.max(records[key]||0,points);
      try { localStorage.setItem(bestKey,JSON.stringify(records)); } catch { /* Private preview. */ }
      get("result").textContent=track.title+" · "+points+" points · "+hits+"/"+notes.length+" hits";
    }
    selectTrack();
    get("title").focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  get("end").onclick=()=>finish(false);
  play.onclick=()=>begin(false);
  listen.onclick=()=>begin(true);
  selectTrack();
})();

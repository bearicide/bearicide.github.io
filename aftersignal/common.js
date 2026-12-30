(function () {
  "use strict";
  const maxAudio = 20 * 1024 * 1024;
  const maxTrack = 180;
  const fonts = {
    system:{label:"Station Sans",stack:"system-ui, sans-serif",weight:760},
    oxanium:{label:"Oxanium",file:"oxanium.ttf",license:"Oxanium-OFL.txt",range:"200 800",weight:760,stack:'"Oxanium", system-ui, sans-serif'},
    lexend:{label:"Lexend",file:"lexend.ttf",license:"Lexend-OFL.txt",range:"100 900",weight:760,stack:'"Lexend", system-ui, sans-serif'},
    bangers:{label:"Bangers",file:"bangers.ttf",license:"Bangers-OFL.txt",range:"400",weight:400,stack:'"Bangers", system-ui, sans-serif'},
    gloock:{label:"Gloock",file:"gloock.ttf",license:"Gloock-OFL.txt",range:"400",weight:400,stack:'"Gloock", Georgia, serif'},
    instrument:{label:"Instrument Serif",file:"instrumentserif.ttf",license:"InstrumentSerif-OFL.txt",range:"400",weight:400,stack:'"Instrument Serif", Georgia, serif'},
    mono:{label:"Space Mono",file:"spacemono.ttf",license:"SpaceMono-OFL.txt",range:"400",weight:400,stack:'"Space Mono", ui-monospace, monospace'},
  };
  const defaultTypography = {heading:"system", body:"system", controls:"system"};
  const defaultConfig = {
    format:"bearwarez-rhythm", version:1, title:"AfterSignal",
    description:"Tune in to the late shift. Four lanes, two frequencies.",
    accent:"#feba73", cover:"", typography:{...defaultTypography},
    tracks:[
      {id:"carrier", title:"Carrier Drift", demo:0, duration:24, sections:["Acquisition","Modulation","Return"]},
      {id:"static", title:"Static Bloom", demo:1, duration:23.08, sections:["Warm-up","Overdrive","Fadeout"]}
    ]
  };
  const text = (value, max) => typeof value === "string" ? value.trim().slice(0,max) : "";
  const data = (value, pattern, max) => typeof value === "string" && value.length <= max && pattern.test(value) ? value : "";
  const audioData = /^data:(?:audio\/[a-z0-9.+-]+|video\/(?:webm|mp4)|application\/ogg);base64,[a-z0-9+/=]+$/i;
  const imageData = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z0-9+/=]+$/i;
  function chart(entries, duration, hard) {
    const last = [-1,-1,-1,-1];
    return (Array.isArray(entries) ? entries.slice(0, 2200) : [])
      .filter(event => Array.isArray(event) && Number.isFinite(event[0]) && event[0] >= .55 &&
        event[0] < duration - .12 && [0,1,2,3].includes(event[1]))
      .map(([time,lane]) => [Math.round(time * 1000) / 1000,lane])
      .sort((a,b) => a[0] - b[0])
      .filter(([time,lane]) => {
        if (time - last[lane] < (hard ? .195 : .285)) return false;
        last[lane] = time;
        return true;
      });
  }
  function normalize(project) {
    if (project?.format !== "bearwarez-rhythm" || project.version !== 1) throw Error("Choose a BEARWAREZ Rhythm project JSON file.");
    const seen = new Set();
    const tracks = (Array.isArray(project.tracks) ? project.tracks.slice(0,12) : []).map((track,index) => {
      if (!track || typeof track !== "object") throw Error("A track is missing its details.");
      let id = text(track.id,50).replace(/[^a-z0-9-]/gi,"") || "track-"+(index+1);
      while (seen.has(id)) id += "-x";
      seen.add(id);
      const demo = track.demo === 0 || track.demo === 1 ? track.demo : undefined;
      const duration = Math.min(maxTrack,Math.max(3,Number(track.duration)||0));
      const audio = data(track.audio,audioData,Math.ceil(maxAudio*4/3)+100);
      if (!audio && demo === undefined) throw Error("A track is missing embedded audio.");
      const sections = ["Opening","Main section","Final section"].map((name,i)=>text(track.sections?.[i],38)||name);
      const standard = chart(track.standard,duration,false), hard = chart(track.hard,duration,true);
      if (demo === undefined && (!standard.length || !hard.length)) throw Error("A track is missing playable charts.");
      return {id,title:text(track.title,64)||"Untitled track",duration,sections,...(demo===undefined?{audio,standard,hard}:{demo})};
    });
    const typography = {...defaultTypography};
    for (const role of Object.keys(typography)) {
      const choice=project.typography?.[role];
      if (typeof choice==="string" && Object.hasOwn(fonts,choice)) typography[role]=choice;
    }
    return {format:project.format,version:1,title:text(project.title,52)||"Untitled station",
      description:text(project.description,180),accent:/^#[\da-f]{6}$/i.test(project.accent)?project.accent:"#feba73",
      cover:data(project.cover,imageData,2800000),typography,tracks};
  }
  function applyTypography(element, typography) {
    for (const [role, choice] of Object.entries(typography)) {
      const font=fonts[choice];
      element.style.setProperty("--project-"+role,font.stack);
      element.style.setProperty("--project-"+role+"-weight",String(font.weight));
    }
    element.style.setProperty("--project-heading-spacing",typography.heading==="system"?"-.075em":"-.028em");
  }
  function demoChart(track, hard) {
    const beat = track.demo ? 60/104 : .6;
    const pattern = track.demo ? [0,2,1,3,0,1,3,2] : [0,1,3,2,1,0,2,3];
    const result = [];
    for (let step=1; step*beat < track.duration-.2; step++) {
      result.push([step*beat,pattern[step%8]]);
      if (hard && step%4!==0) result.push([(step+.5)*beat,pattern[(step+3)%8]]);
    }
    return chart(result,track.duration,hard);
  }
  function fromAudio(buffer,duration) {
    const samples=buffer.getChannelData(0);
    const size=Math.max(256,Math.round(buffer.sampleRate*.012));
    const step=size/buffer.sampleRate;
    const strengths=[];
    let baseline=.001, previous=.001;
    for (let start=0;start<Math.min(samples.length,duration*buffer.sampleRate);start+=size) {
      let energy=0, edges=0;
      for(let i=start+2;i<Math.min(samples.length,start+size);i+=2) {
        energy+=samples[i]*samples[i];
        edges+=Math.abs(samples[i]-samples[i-2]);
      }
      const envelope=Math.sqrt(energy/size)+edges/size*.45;
      strengths.push(Math.max(0,envelope-previous)*1.6+Math.max(0,envelope-baseline)*.25);
      previous=envelope;
      baseline=.86*baseline+.14*envelope;
    }
    const candidates=strengths.map((value,i)=>({time:(i+.5)*step,value,i}))
      .filter(p=>p.time>=.58 && p.time<duration-.2 && p.value>.002 &&
        p.value>=strengths[p.i-1] && p.value>strengths[p.i+1]);
    function make(hard) {
      const interval=hard ? .245 : .465;
      const chosen=[];
      for(const peak of candidates) {
        const last=chosen.at(-1);
        if(!last || peak.time-last.time>=interval) chosen.push(peak);
        else if(peak.value>last.value*1.12 && (!chosen.at(-2) || peak.time-chosen.at(-2).time>=interval)) chosen[chosen.length-1]=peak;
      }
      if(chosen.length<4) throw Error("Too few clear transients. Try a recording with a stronger beat.");
      const pattern=[0,2,1,3,2,0,3,1];
      return chart(chosen.map(({time},i)=>[time,pattern[i%pattern.length]]),duration,hard);
    }
    return {standard:make(false),hard:make(true)};
  }
  window.BearRhythm = {maxAudio,maxTrack,defaultConfig,defaultTypography,fonts,applyTypography,normalize,demoChart,fromAudio};
})();

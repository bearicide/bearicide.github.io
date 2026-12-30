(() => {
  "use strict";
  const {defaultConfig,defaultTypography,fonts,applyTypography,normalize,fromAudio,maxAudio,maxTrack} = window.BearRhythm;
  const $ = id => document.getElementById(id);
  const title=$("project-title"), description=$("project-description"), accent=$("accent");
  const importStatus=$("import-status"), exportStatus=$("export-status"), preview=$("preview-frame");
  const audioTypes={mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/ogg",
    flac:"audio/flac",m4a:"audio/mp4",aac:"audio/aac",webm:"audio/webm"};
  let project=normalize(defaultConfig), previewUrl, exportFiles, revision=0, audioLocked=false;
  let remoteAbort;
  const defaultSections=["Opening","Main section","Final section"];
  const fontSample=$("font-sample");
  const bundledFonts=new Map();
  function refreshFonts(){
    for(const [role, choice] of Object.entries(project.typography)) $("font-"+role).value=choice;
    applyTypography(fontSample,project.typography);
    $("font-sample-title").textContent=project.title.trim()||"Untitled station";
  }
  for(const role of Object.keys(defaultTypography)){
    const select=$("font-"+role);
    for(const [key,font] of Object.entries(fonts)) select.add(new Option(font.label,key));
    select.onchange=()=>{
      project.typography[role]=select.value;
      refreshFonts();
      edit();
    };
  }
  $("reset-fonts").onclick=()=>{
    project.typography={...defaultTypography};
    refreshFonts();
    edit();
  };
  function edit() {
    revision++;
    if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
    preview.removeAttribute("src");
    preview.hidden=true;
    exportStatus.textContent="";
  }
  function useProject(newProject){
    project=normalize(newProject);
    title.value=project.title;
    description.value=project.description;
    accent.value=project.accent;
    document.documentElement.style.setProperty("--accent",accent.value);
    refreshFonts();
    renderTracks();
    edit();
  }
  for(const [field,key] of [[title,"title"],[description,"description"],[accent,"accent"]]){
    field.addEventListener("input",()=>{
      project[key]=field.value;
      if(field===title) refreshFonts();
      if(field===accent) document.documentElement.style.setProperty("--accent",accent.value);
      edit();
    });
  }
  function renderTracks(){
    const list=$("track-list");
    list.replaceChildren();
    if(!project.tracks.length){list.textContent="No tracks yet.";return;}
    for(const track of project.tracks){
      const row=document.createElement("div"), label=document.createElement("label"), input=document.createElement("input");
      const summary=document.createElement("small"), remove=document.createElement("button");
      input.value=track.title;
      input.maxLength=64;
      label.className="field";
      summary.textContent=Math.round(track.duration)+" sec · "+(track.audio?
        track.standard.length+" Standard / "+track.hard.length+" Hard notes":"Original demo");
      input.setAttribute("aria-label","Track title");
      input.oninput=()=>{track.title=input.value;edit();};
      remove.textContent="Remove";
      remove.setAttribute("aria-label","Remove "+track.title);
      remove.onclick=()=>{
        project.tracks=project.tracks.filter(item=>item!==track);
        renderTracks();
        edit();
      };
      label.append(input,summary);
      row.className="track-row";
      const controls=document.createElement("div"), earlier=document.createElement("button");
      controls.className="actions";
      earlier.textContent="Move up";
      earlier.disabled=project.tracks[0]===track;
      earlier.onclick=()=>{
        const index=project.tracks.indexOf(track);
        if(index<1) return;
        project.tracks.splice(index,1);
        project.tracks.splice(index-1,0,track);
        renderTracks();
        edit();
      };
      controls.append(earlier,remove);
      row.append(label,controls);
      const parts=document.createElement("details"), header=document.createElement("summary");
      header.textContent="Section names";
      parts.append(header);
      track.sections.forEach((section,index)=>{
        const field=document.createElement("label"), name=document.createElement("input");
        field.className="field";field.textContent="Section "+(index+1);
        name.value=section;name.maxLength=38;
        name.oninput=()=>{track.sections=[...track.sections];track.sections[index]=name.value;edit();};
        field.append(name);parts.append(field);
      });
      row.append(parts);
      list.append(row);
    }
  }
  $("blank").onclick=()=>{
    if((project.tracks.length||project.cover) && !confirm("Start a blank project? Save your current project JSON first if you want to keep it.")) return;
    remoteAbort?.abort();
    useProject({...defaultConfig,title:"Untitled station",description:"",tracks:[]});
    importStatus.textContent="Blank project ready.";
  };
  function asData(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error("This file could not be read."));
      reader.readAsDataURL(blob);
    });
  }
  async function coverFrom(file) {
    if(!/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type) || file.size>2*1024*1024) {
      throw Error("Choose a PNG, JPEG, WebP, GIF, or AVIF image under 2 MB.");
    }
    const expected=revision;
    const image=await asData(file);
    if(expected!==revision) throw Error("The project changed. Choose the cover again.");
    project.cover=image;
    edit();
  }
  $("cover-file").onchange=async event=>{
    try {if(event.target.files[0]){await coverFrom(event.target.files[0]);importStatus.textContent="Cover added.";}}
    catch(error){importStatus.textContent=error.message;}
    finally{event.target.value="";}
  };
  $("clear-cover").onclick=()=>{project.cover="";edit();importStatus.textContent="Cover removed.";};
  function durationOf(blob){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(blob), audio=document.createElement("audio");
      function finish(result){
        clearTimeout(timeout);
        audio.onloadedmetadata=audio.onerror=null;
        audio.removeAttribute("src");
        audio.load();
        URL.revokeObjectURL(url);
        Number.isFinite(result)?resolve(result):reject(Error("This browser couldn’t read the recording duration."));
      }
      const timeout=setTimeout(()=>finish(NaN),6000);
      audio.preload="metadata";
      audio.onloadedmetadata=()=>finish(audio.duration);
      audio.onerror=()=>finish(NaN);
      audio.src=url;
    });
  }
  async function addAudio(blob,name) {
    if(audioLocked) throw Error("Wait for the current recording to finish importing.");
    if(project.tracks.length>=12) throw Error("A project can use up to 12 tracks.");
    if(blob.size>maxAudio) throw Error("The recording exceeds the 20 MB limit.");
    const ext=name.split(".").at(-1)?.toLowerCase();
    const type=/^(audio\/|video\/(?:webm|mp4)$|application\/ogg$)/i.test(blob.type)?blob.type.split(";")[0]:audioTypes[ext];
    if(!type) throw Error("Choose a supported audio file such as MP3, WAV, M4A, or Ogg.");
    if(project.tracks.reduce((sum,t)=>sum+(t.audio?.length||0),0)+blob.size*4/3>50*1024*1024) throw Error("This project is full. Try smaller recordings or remove a track.");
    const media=blob.type===type?blob:new Blob([blob],{type});
    const expected=revision;
    audioLocked=true;
    let context;
    try{
      const length=await durationOf(media);
      if(length<3 || length>maxTrack+.1) throw Error("Use a recording between 3 seconds and 3 minutes.");
      context=new AudioContext();
      const buffer=await context.decodeAudioData(await media.arrayBuffer());
      const duration=Math.min(maxTrack,buffer.duration);
      const charts=fromAudio(buffer,duration);
      const audio=await asData(media);
      if(expected!==revision) throw Error("The project changed while audio was loading. Add this track again.");
      const id=crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
      project.tracks.push({id,title:name.replace(/\.[^.]+$/,""),duration,sections:defaultSections,audio,...charts});
      renderTracks();
      edit();
    } finally {
      audioLocked=false;
      context?.close().catch(()=>{});
    }
  }
  $("audio-file").onchange=async event=>{
    const files=[...event.target.files];
    event.target.value="";
    const results=[];
    for(const file of files){
      importStatus.textContent="Analyzing "+file.name+"…";
      try{await addAudio(file,file.name);results.push(file.name+" added.");}
      catch(error){results.push(file.name+" · "+error.message);}
    }
    importStatus.textContent=results.join(" ");
    exportStatus.textContent=results.join(" ");
  };
  const maxHTML=57*1024*1024;
  const maxSite=1500000;
  function safeURL(candidate,base){
    if(typeof candidate!=="string" || !candidate.trim()) return "";
    try{
      const url=new URL(candidate,base||undefined);
      return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password?url.href:"";
    }catch{return "";}
  }
  async function getRemote(url,limit,signal) {
    const response=await fetch(url,{credentials:"omit",signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
    if(!response.ok || !response.body) throw Error("The source could not be opened.");
    if(Number(response.headers.get("content-length"))>limit) throw Error("The source exceeds the size limit.");
    const reader=response.body.getReader(), chunks=[];
    let bytes=0;
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done) break;
        bytes+=value.byteLength;
        if(bytes>limit) throw Error("The source exceeds the size limit.");
        chunks.push(value);
      }
    }finally{
      await reader.cancel().catch(()=>{});
    }
    return {blob:new Blob(chunks,{type:response.headers.get("content-type")?.split(";")[0]||""}),url:response.url};
  }
  function siteDetails(source,base) {
    const markup=document.createElement("template");
    markup.innerHTML=source;
    const page=markup.content;
    const metadata=name=>page.querySelector('meta[property="'+name+'"], meta[name="'+name+'"]')?.content.trim();
    const cover=safeURL(metadata("og:image")||metadata("twitter:image"),base);
    const media=new Set();
    function add(candidate,explicitAudio=false){
      if(!candidate) return;
      const url=safeURL(candidate,base);
      if(url && (explicitAudio || /\.(?:mp3|wav|m4a|aac|ogg|flac|opus|webm)$/i.test(new URL(url).pathname))) media.add(url);
    }
    add(metadata("og:audio"),true);
    add(metadata("og:audio:url"),true);
    for(const element of page.querySelectorAll("audio[src], audio source[src], video source[src], a[href]")){
      add(element.getAttribute("src")||element.getAttribute("href"),element.closest("audio")!==null);
      if(media.size>=12) break;
    }
    const pageTitle=metadata("og:title")||page.querySelector("title, h1")?.textContent;
    const summary=metadata("og:description")||metadata("description");
    if(pageTitle) project.title=pageTitle.trim().slice(0,52);
    if(summary) project.description=summary.slice(0,180);
    title.value=project.title;
    description.value=project.description;
    refreshFonts();
    if(pageTitle||summary) edit();
    const result=$("media-items");
    result.replaceChildren();
    function choice(label,action){
      const button=document.createElement("button"), wrap=document.createElement("div");
      wrap.className="track-row";
      button.textContent=label;
      button.onclick=async()=>{
        button.disabled=true;
        importStatus.textContent="Importing media…";
        const controller=new AbortController();
        try{await action(controller.signal);importStatus.textContent="Media imported.";}
        catch(error){importStatus.textContent=(error instanceof TypeError?
          "The source blocked browser access. Download the media you have permission to use and choose it as a file.":error.message);}
        finally{button.disabled=false;}
      };
      wrap.append(button);
      result.append(wrap);
    }
    if(cover) choice("Import site cover",async signal=>coverFrom((await getRemote(cover,2*1024*1024,signal)).blob));
    for(const url of media){
      const basename=new URL(url).pathname.split("/").at(-1)||"Imported audio";
      let filename=basename;
      try{filename=decodeURIComponent(basename);}catch { /* Keep the encoded filename. */ }
      choice("Import "+filename.slice(0,55),async signal=>addAudio((await getRemote(url,maxAudio,signal)).blob,filename));
    }
    $("site-media").hidden=!result.children.length;
    if(!pageTitle&&!summary&&!cover&&!media.size) throw Error("No title, description, cover, or audio links were found.");
    importStatus.textContent="Site details loaded. Choose any media you want to import.";
  }
  $("site-form").onsubmit=async event=>{
    event.preventDefault();
    const url=safeURL($("site-url").value);
    if(!url){importStatus.textContent="Enter a public HTTP or HTTPS URL.";return;}
    remoteAbort?.abort();
    const controller=new AbortController(), expected=revision;
    remoteAbort=controller;
    $("site-button").disabled=true;
    importStatus.textContent="Reading site metadata…";
    try{
      const source=await getRemote(url,maxSite,controller.signal);
      if(expected!==revision) throw Error("The project changed while the site was loading. Try again.");
      siteDetails(await source.blob.text(),source.url);
    }catch(error){
      if(controller.signal.aborted) return;
      if(error instanceof TypeError){
        importStatus.textContent="The browser couldn’t read this site directly. Paste its HTML source or upload an HTML file.";
        $("paste-site").open=true;
      }else importStatus.textContent=error.message;
    }finally{
      if(remoteAbort===controller){remoteAbort=null;$("site-button").disabled=false;}
    }
  };
  $("parse-site").onclick=()=>{
    const source=$("site-source").value;
    try{
      if(source.length>maxSite) throw Error("Paste up to 1.5 MB of HTML.");
      siteDetails(source,safeURL($("site-url").value));
    }catch(error){importStatus.textContent=error.message;}
  };
  $("project-file").onchange=async event=>{
    const file=event.target.files[0];
    event.target.value="";
    if(!file) return;
    try{
      if(file.size>maxHTML) throw Error("The project file is too large.");
      const source=await file.text();
      if(/\.json$/i.test(file.name)){
        useProject(JSON.parse(source));
        importStatus.textContent="Saved project loaded.";
      }else{
        const embedded=source.match(/<script id="project" type="application\/json">([\s\S]*?)<\/script>/i);
        if(embedded){
          useProject(JSON.parse(embedded[1]));
          importStatus.textContent="Playable HTML reopened for editing.";
        }else{
          if(source.length>maxSite) throw Error("Choose a site HTML file under 1.5 MB.");
          siteDetails(source,safeURL($("site-url").value));
        }
      }
    }catch(error){importStatus.textContent=error.message;}
  };
  function filename(saved){return saved.title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"bearwarez-rhythm";}
  function bundleFont(key) {
    if(!bundledFonts.has(key)){
      const {label,file,license,range}=fonts[key];
      const load=async name=>{
        const response=await fetch("fonts/"+name);
        if(!response.ok) throw Error("The Builder couldn’t load "+label+".");
        return response;
      };
      const bundle=Promise.all([load(file).then(response=>response.blob()),load(license).then(response=>response.text())])
        .then(async ([font,notice])=>{
          const data=await asData(new Blob([font],{type:"font/ttf"}));
          return {css:'@font-face{font-family:"'+label+'";src:url("'+data+'") format("truetype");font-weight:'+range+';font-display:swap}',notice};
        }).catch(error=>{bundledFonts.delete(key);throw error;});
      bundledFonts.set(key,bundle);
    }
    return bundledFonts.get(key);
  }
  async function makeHTML(saved){
    if(!exportFiles){
      exportFiles=Promise.all(["index.html","game.css","common.js","game.js"].map(async path=>{
        const response=await fetch(path);
        if(!response.ok) throw Error("The Builder couldn’t load its template files.");
        return response.text();
      })).catch(error=>{exportFiles=null;throw error;});
    }
    const [template,css,common,runtime]=await exportFiles;
    const selected=new Set(Object.values(saved.typography).filter(key=>fonts[key].file));
    const localFonts=await Promise.all([...selected].map(bundleFont));
    const typeCSS=localFonts.map(font=>font.css).join("\n");
    const notices=localFonts.map(font=>font.notice.replace(/-->/g,"—>")).join("\n\n");
    const serialized=JSON.stringify(saved).replace(/</g,"\\u003c");
    return template
      .replace('<link rel="stylesheet" href="game.css">',()=>"<style>"+typeCSS+"\n"+css+"</style>")
      .replace(/<link[^>]+data-fonts>/g,()=>notices?"<!-- Bundled font licenses\n"+notices+"\n-->":"")
      .replace(/<link[^>]+data-hosted>|<script[^>]+data-hosted><\/script>/g,"")
      .replace(/<nav><a data-builder[\s\S]*?<\/nav>/,"")
      .replace('<script src="common.js"></script>',()=>'<script id="project" type="application/json">'+serialized+"</script>\n<script>"+common+"</script>")
      .replace('<script src="game.js"></script>',()=>"<script>"+runtime+"</script>");
  }
  function download(content,type,name){
    const url=URL.createObjectURL(new Blob([content],{type}));
    const link=document.createElement("a");
    link.href=url;link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  for(const [button,action] of [["preview","preview"],["save-html","html"],["save-json","json"]]){
    $(button).onclick=async()=>{
      const expected=revision;
      try{
        const saved=normalize(project), name=filename(saved);
        if(action==="json"){
          download(JSON.stringify(saved,null,2),"application/json",name+".json");
          exportStatus.textContent="Project JSON exported. Open it in the Builder to resume editing.";
          return;
        }
        if(!saved.tracks.length) throw Error("Add a track before previewing or exporting a game.");
        const html=await makeHTML(saved);
        if(expected!==revision) throw Error("The project changed. Try again.");
        if(action==="html"){
          download(html,"text/html",name+".html");
          exportStatus.textContent="Playable HTML exported. Open it in a browser to play offline.";
        }else{
          if(previewUrl) URL.revokeObjectURL(previewUrl);
          previewUrl=URL.createObjectURL(new Blob([html],{type:"text/html"}));
          preview.src=previewUrl;
          preview.hidden=false;
          exportStatus.textContent="Preview ready. Press Play track in the preview.";
        }
      }catch(error){exportStatus.textContent=error.message;}
    };
  }
  useProject(project);
})();

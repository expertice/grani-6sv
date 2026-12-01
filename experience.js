"use strict";

function makeCubeEffects() {
  let audio, master, gesture;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = ["#1986ac","#ff9646","#2784dd"];
  function wake() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!audio) {
      audio = new Audio();
      master = audio.createGain();
      master.gain.value = .26;
      master.connect(audio.destination);
    }
    if (audio.state === "suspended") void audio.resume().catch(()=>{});
  }
  function sound(kind) {
    if (!audio) return;
    if (audio.state === "suspended") {
      void audio.resume().then(()=>{if(audio.state==="running") sound(kind);},()=>{});
      return;
    }
    if (audio.state !== "running") return;
    const profiles = {tap:[330,490,.055,.17,"sine"],swipe:[500,210,.095,.15,"triangle"],
      turn:[190,95,.13,.22,"triangle"],win:[390,780,.22,.21,"sine"],mark:[520,650,.076,.18,"triangle"]};
    const [start,end,length,volume,wave] = profiles[kind];
    const now = audio.currentTime;
    const tone = audio.createOscillator(), envelope = audio.createGain();
    tone.type = wave;
    tone.frequency.setValueAtTime(start,now);
    tone.frequency.exponentialRampToValueAtTime(end,now+length);
    envelope.gain.setValueAtTime(.001,now);
    envelope.gain.linearRampToValueAtTime(volume,now+.009);
    envelope.gain.exponentialRampToValueAtTime(.001,now+length);
    tone.connect(envelope).connect(master);
    tone.start(now);
    tone.stop(now+length);
  }
  function burst(event, strength) {
    if (reduced.matches || event.pointerType === "") return;
    const dialog = event.target.closest?.("dialog[open]");
    const placed = dialog?.getBoundingClientRect();
    const spark = document.createElement("span");
    spark.className = "input-spark";
    spark.setAttribute("aria-hidden","true");
    spark.style.left = (event.clientX-(placed?.left||0))+"px";
    spark.style.top = (event.clientY-(placed?.top||0))+"px";
    for (let k=0;k<5;k++) {
      const dash = document.createElement("i");
      dash.style.setProperty("--angle",(k*72+14)+"deg");
      dash.style.setProperty("--reach",(strength+4*(k%2))+"px");
      dash.style.background = palette[k%palette.length];
      spark.append(dash);
    }
    (dialog||document.body).append(spark);
    setTimeout(()=>spark.remove(),360);
  }
  document.addEventListener("pointerdown",event=>{
    if (!event.isPrimary || event.button!==0) return;
    wake();
    sound("tap");
    burst(event,17);
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
  },true);
  document.addEventListener("pointermove",event=>{
    if (gesture?.id!==event.pointerId || Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<16) return;
    gesture=undefined;
    wake();
    sound("swipe");
    burst(event,25);
  },true);
  for(const name of ["pointerup","pointercancel"]) document.addEventListener(name,event=>{
    if (gesture?.id===event.pointerId) gesture=undefined;
  },true);
  document.addEventListener("keydown",event=>{
    if(event.key!=="Enter"&&event.key!==" ") return;
    wake();
    sound("tap");
  },true);
  return {sound};
}

const winningLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function xoOutcome(board) {
  for (const [a,b,c] of winningLines) if (board[a] && board[a]===board[b] && board[a]===board[c]) return board[a];
  return board.includes("") ? "" : "draw";
}

function xoComputerMove(board) {
  function score(turn,depth) {
    const end = xoOutcome(board);
    if(end) return end==="O" ? 10-depth : end==="X" ? depth-10 : 0;
    let best = turn==="O" ? -Infinity : Infinity;
    for(let i=0;i<9;i++) {
      if(board[i]) continue;
      board[i]=turn;
      const next = score(turn==="O"?"X":"O",depth+1);
      board[i]="";
      best = turn==="O" ? Math.max(best,next) : Math.min(best,next);
    }
    return best;
  }
  let pick=-1, best=-Infinity;
  for(const i of [4,0,2,6,8,1,3,5,7]) {
    if(board[i]) continue;
    board[i]="O";
    const next=score("X",1);
    board[i]="";
    if(next>best) { best=next; pick=i; }
  }
  return pick;
}

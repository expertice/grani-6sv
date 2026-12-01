"use strict";

function makeLikeState(configuredUrl, countFile, environment = globalThis) {
  const host = environment.location.hostname;
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  const endpoint = configuredUrl.trim() || (isLoopback ? "./api/likes" : "");
  const state = {liked:false,total:null,pending:false,shared:Boolean(endpoint)};
  const keys = {voter:"grani-like-voter",queued:"grani-like-pending"};
  function read(key) {
    try { return environment.localStorage.getItem(key); } catch { return null; }
  }
  function save(key,value) {
    try {
      if(value===null) environment.localStorage.removeItem(key);
      else environment.localStorage.setItem(key,value);
    } catch {}
  }

  let voter=endpoint ? read(keys.voter) : null;
  if(endpoint && !/^[0-9a-f]{32}$/.test(voter ?? "")) {
    voter=Array.from(environment.crypto.getRandomValues(new Uint8Array(16)),
      byte=>byte.toString(16).padStart(2,"0")).join("");
    save(keys.voter,voter);
  }
  let queued=Boolean(voter && read(keys.queued)===voter);

  async function request(target, options) {
    const response=await environment.fetch(target,{cache:"no-store",credentials:"omit",...options});
    if(!response.ok) throw new Error("Счётчик недоступен");
    const result=await response.json();
    if(!Number.isSafeInteger(result.total) || result.total<0) throw new Error("Ошибка счётчика");
    return result;
  }

  function apply(result) {
    state.total=Math.max(state.total ?? 0,result.total);
    if(result.liked===true) {
      state.liked=true;
      queued=false;
      save(keys.queued,null);
    }
  }

  const writeOptions={method:"POST",body:voter,keepalive:true};
  async function sendVote() {
    state.pending=true;
    try {
      const result=await request(endpoint,writeOptions);
      if(result.liked!==true) throw new Error("Лайк не подтверждён");
      apply(result);
    } finally {
      state.pending=false;
    }
  }

  state.refresh=async () => {
    if(endpoint) {
      try {
        if(queued && !state.pending) await sendVote();
        else {
          const target=new URL(endpoint,environment.location.href);
          target.searchParams.set("voter",voter);
          apply(await request(target.href));
        }
        return;
      } catch {
        if(state.total!==null) return;
      }
    }
    const target=new URL(countFile,environment.location.href);
    const result=await request(target.href);
    if(state.total===null) state.total=result.total;
  };

  state.vote=async () => {
    if(state.pending || state.liked) return;
    if(!endpoint) {
      state.liked=true;
      return;
    }
    queued=true;
    save(keys.queued,voter);
    await sendVote();
  };

  state.flush=() => {
    if(!queued || !endpoint) return;
    if(!environment.navigator?.sendBeacon?.(endpoint,voter)) {
      void environment.fetch(endpoint,{credentials:"omit",...writeOptions}).catch(()=>{});
    }
  };

  return state;
}

"use strict";

function makeLikeState(configuredUrl, environment = globalThis) {
  const localKey = "grani-6sv-vote";
  const voterKey = "grani-6sv-voter";
  const safeStorage = {
    read(key) { try { return environment.localStorage.getItem(key); } catch { return null; } },
    write(key, value) { try { environment.localStorage.setItem(key,value); } catch {} },
  };
  const host = environment.location.hostname;
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  const endpoint = configuredUrl.trim() || (isLoopback ? "./api/likes" : "");
  const state = {shared:Boolean(endpoint),liked:false,total:null,pending:false};

  let voter = safeStorage.read(voterKey);
  if (!voter && endpoint) {
    const bytes = environment.crypto.getRandomValues(new Uint8Array(16));
    voter = Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
    safeStorage.write(voterKey,voter);
  }

  function readLocal() {
    state.liked ||= safeStorage.read(localKey) === "1";
    state.total = Number(state.liked);
  }

  async function request(method) {
    const headers = {"X-Voter-Id":voter};
    const options = {method,headers,cache:"no-store"};
    const response = await environment.fetch(endpoint,options);
    if (!response.ok) throw new Error("Счётчик недоступен");
    const result = await response.json();
    if (!Number.isSafeInteger(result.total) || result.total < 0 || typeof result.liked !== "boolean") {
      throw new Error("Ошибка счётчика");
    }
    state.total = Math.max(state.total ?? 0,result.total);
    state.liked ||= result.liked;
  }

  state.refresh = async () => {
    if (!endpoint) { readLocal(); return; }
    await request("GET");
  };

  state.vote = async () => {
    if (state.pending || state.liked) return;
    state.pending = true;
    try {
      if (endpoint) {
        await request("POST");
        if (!state.liked) throw new Error("Лайк не подтверждён");
      } else {
        safeStorage.write(localKey,"1");
        state.liked = true;
        readLocal();
      }
    } finally {
      state.pending = false;
    }
  };

  if (!endpoint) readLocal();
  return state;
}

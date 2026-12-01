"use strict";

function makeLikeState(configuredUrl, countFile, environment = globalThis) {
  const host = environment.location.hostname;
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  const endpoint = configuredUrl.trim() || (isLoopback ? "./api/likes" : "");
  const state = {liked:false,total:null,pending:false};

  // The token lives only with this page. No browser storage or cookies are used.
  const voter = endpoint ? Array.from(environment.crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2,"0")).join("") : null;

  async function request(target, options) {
    const response = await environment.fetch(target,{cache:"no-store",credentials:"omit",...options});
    if (!response.ok) throw new Error("Счётчик недоступен");
    const result = await response.json();
    if (!Number.isSafeInteger(result.total) || result.total < 0) throw new Error("Ошибка счётчика");
    return result;
  }

  state.refresh = async () => {
    if (endpoint) {
      const result = await request(endpoint,{headers:{"X-Voter-Id":voter}});
      state.total = result.total;
      state.liked ||= result.liked === true;
      return;
    }
    const target = new URL(countFile,environment.location.href);
    target.searchParams.set("t", environment.Date.now());
    state.total = (await request(target.href)).total;
  };

  state.vote = async () => {
    if (state.pending || state.liked) return;
    state.pending = true;
    try {
      if (endpoint) {
        const result = await request(endpoint,{method:"POST",headers:{"X-Voter-Id":voter}});
        if (result.liked !== true) throw new Error("Лайк не подтверждён");
        state.total = result.total;
      }
      state.liked = true;
    } finally {
      state.pending = false;
    }
  };

  return state;
}

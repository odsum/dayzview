// Shared request/response transport for the player layouts.
(() => {
  'use strict';
  const create = (prefix, { timeout = 25000, schedule = setTimeout, cancel = clearTimeout } = {}) => {
    const pending = new Map();
    let sequence = 0, closed = false;
    const onMessage = (event) => {
      if (event.source !== window || event.origin !== location.origin || event.data?.dayzview !== 'res') return;
      pending.get(event.data.id)?.(event.data.res);
    };
    window.addEventListener('message', onMessage);
    const ask = (op, payload) => {
      if (closed) return Promise.resolve({ off: true });
      return new Promise((resolve) => {
        const id = `${prefix}-${crypto.randomUUID()}-${++sequence}`;
        const finish = (res) => {
          if (!pending.has(id)) return;
          pending.delete(id);
          cancel(timer);
          resolve(res ?? { error: 'No answer from the extension' });
        };
        const timer = schedule(() => finish(), timeout);
        pending.set(id, finish);
        window.postMessage({ dayzview: 'req', id, op, payload }, location.origin);
      });
    };
    const close = (result = { off: true }) => {
      if (closed) return;
      closed = true;
      window.removeEventListener('message', onMessage);
      for (const finish of pending.values()) finish(result);
    };
    return Object.freeze({ ask, close });
  };
  window.DZVRoomRPC = Object.freeze({ create });
})();

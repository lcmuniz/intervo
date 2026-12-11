const base =
  process.env.DATABASE_URL ??
  "postgres://intervo:intervo@127.0.0.1:5442/intervo";

export const urlAdmin = base;
export const urlTeste = base.replace(/\/[^/]+$/, "/intervo_teste");

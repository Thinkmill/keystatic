type Handler = ReturnType<
  typeof import('../dist/keystatic-astro-api.js').makeHandler
>;

export declare const all: Handler;
export declare const ALL: Handler;
export declare const prerender = false;

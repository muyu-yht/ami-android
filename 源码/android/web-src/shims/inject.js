export { Buffer } from 'buffer';
export const process = {
  platform: 'android',
  env: {},
  versions: {},
  cwd: () => '/ami-data',
  nextTick: (fn, ...args) => Promise.resolve().then(() => fn(...args)),
};

export const APP = process.env.QA_BASE ?? "http://127.0.0.1:4321";
export const hScroll = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

const key = 'platestack.training.v1';
export async function read() { return localStorage.getItem(key); }
export async function write(text) { localStorage.setItem(key,text); }

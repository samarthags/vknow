const KEY='vknow:last-estimate:v1';
export function readEstimate(){try{const r=JSON.parse(localStorage.getItem(KEY)||'null');return r&&['rank','marks'].includes(r.mode)&&r.result&&typeof r.result==='object'?r:null;}catch{return null;}}
export function saveEstimate(mode,result){const value={mode,result,when:Date.now()};try{localStorage.setItem(KEY,JSON.stringify(value));}catch{}return value;}
export function clearEstimate(){try{localStorage.removeItem(KEY);}catch{}}

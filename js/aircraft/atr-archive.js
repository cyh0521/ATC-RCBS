// Lossless graph archive: geometry arrays are interned; animation/material objects keep their identities.
const AtrArchiveCodec=(()=>{
 function unpack(data){
  if(![1,2].includes(data.version))throw Error('不支援的 ATR 模型版本');
  let numbers=data.numberValues;if(data.version===2&&!numbers){const raw=atob(data.numbers),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);numbers=new Float64Array(bytes.buffer);}
  const objects=data.nodes.map(n=>['a','n'].includes(n[0])?[]:{});
  const value=v=>data.version===2&&typeof v==='number'?objects[v]:v&&typeof v==='object'?(Object.hasOwn(v,'r')?objects[v.r]:v.z===1?-0:v.u===1?undefined:Object.hasOwn(v,'n')?v.n:v):v;
  data.nodes.forEach((n,i)=>{const out=objects[i];if(n[0]==='n')for(let j=0;j<n[2];j++)out.push(numbers[n[1]+j]);else if(n[0]==='a')for(const v of n[1])out.push(value(v));else if(n[0]==='p'){for(const [key,v]of Object.entries(data.materials[n[1]]))out[key]=value(v);for(const [key,v] of n[2])out[key]=value(v);}else for(const [key,v]of n[1])out[key]=value(v);});
  return value(data.root);
 }
 function readBinary(bytes){
  const magic=new TextDecoder().decode(bytes.subarray(0,4));if(!['ATR3','ATR4'].includes(magic))throw Error('ATR 模型格式錯誤');
  let offset=4,current=0,previousOffset=0;const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const uint=()=>{let n=0,m=1,b;do{b=bytes[offset++];if(b===undefined)throw Error('ATR 模型資料不完整');n+=(b&127)*m;m*=128;}while(b&128);return n;};
  const strings=[],decoder=new TextDecoder();for(let i=uint();i>0;i--){const n=uint();strings.push(decoder.decode(bytes.subarray(offset,offset+n)));offset+=n;}
  const value=()=>{const type=bytes[offset++];if(type===0){const n=uint();return magic==='ATR4'?current+(n%2?-(n+1)/2:n/2):n;}if(type===1)return null;if(type===2)return false;if(type===3)return true;if(type===4)return strings[uint()];if(type===5)return {u:1};if(type===6){const n=view.getFloat64(offset,true);offset+=8;return Object.is(n,-0)?{z:1}:{n};}throw Error('ATR 數值格式錯誤');};
  const entries=()=>{const list=[];for(let i=uint();i>0;i--)list.push([strings[uint()],value()]);return list;};
  const root=value(),materials=[];for(let i=uint();i>0;i--)materials.push(Object.fromEntries(entries()));
  const nodes=[];for(let i=uint();i>0;i--){current=nodes.length;const type=bytes[offset++];if(type===0){const a=[];for(let j=uint();j>0;j--)a.push(value());nodes.push(['a',a]);}else if(type===1){const n=uint(),start=magic==='ATR4'?previousOffset+(n%2?-(n+1)/2:n/2):n;previousOffset=start;nodes.push(['n',start,uint()]);}else if(type===2)nodes.push(['p',uint(),entries()]);else if(type===3)nodes.push(['o',entries()]);else throw Error('ATR 網格格式錯誤');}
  const count=uint(),buffer=new Uint8Array(count*8);if(bytes.length-offset!==buffer.length)throw Error('ATR 座標資料不完整');
  for(let lane=0;lane<8;lane++)for(let i=0;i<count;i++)buffer[i*8+lane]=bytes[offset+lane*count+i];
  return {version:2,root,materials,nodes,numberValues:new Float64Array(buffer.buffer)};
 }
 async function decode(archive){
  if(typeof DecompressionStream==='undefined')throw Error('瀏覽器不支援模型解壓縮，請更新瀏覽器。');
  const raw=atob(archive),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data=new Uint8Array(await new Response(stream).arrayBuffer());return unpack(data[0]===65?readBinary(data):JSON.parse(new TextDecoder().decode(data)));
 }
 return {unpack,decode,readBinary};
})();

(()=>{
const box=document.createElement('details');box.style.cssText='margin:16px;padding:12px;border:1px solid #789;background:#eef3f6;color:#172832';
const title=document.createElement('summary');title.textContent='新增航空公司與塗裝設定';box.append(title);
const form=document.createElement('form');box.append(form);
const field=(text,tag='input')=>{const label=document.createElement('label');label.style.cssText='display:block;margin:8px 0';const input=document.createElement(tag);input.required=true;label.append(text+' ',input);form.append(label);return input;};
const model=field('機型','select'),airline=field('航空公司名稱'),code=field('航空公司代碼'),name=field('塗裝名稱'),id=field('塗裝代碼'),base=field('使用的外觀','select');
code.pattern=id.pattern='[a-z0-9-]+';code.placeholder='例如 eva';id.placeholder='例如 eva-special';
for(const m of Object.keys(FleetPaints.models))model.add(new Option(m,m));
const fill=()=>{base.replaceChildren();for(const p of FleetPaints.builtins[model.value])base.add(new Option(p.airline+' · '+p.name,p.id));};model.onchange=fill;fill();
const note=document.createElement('p');note.textContent='同一航空公司請沿用相同代碼。設定儲存於此瀏覽器，任務匯出時會一併攜帶。使用的外觀決定實際顯示圖案。';form.append(note);
const button=document.createElement('button');button.type='submit';button.textContent='儲存航空公司與塗裝';form.append(button);
const status=document.createElement('p');status.setAttribute('role','status');form.append(status);
form.onsubmit=e=>{e.preventDefault();try{FleetPaints.add(model.value,{id:id.value.trim(),airlineId:code.value.trim(),airline:airline.value.trim(),name:name.value.trim(),baseLivery:base.value});status.textContent='已儲存，航空公司及塗裝選項已更新。';}catch(e){status.textContent=e.message;}};
const aside=document.querySelector('aside');(aside||document.body).append(box);
})();
(()=>{
 const box=document.createElement('details');box.style.cssText='margin:16px;padding:12px;border:1px solid #789;background:#eef3f6;color:#172832';
 const title=document.createElement('summary');title.textContent='機型設定 · 大型機／小型機';box.append(title);
 const note=document.createElement('p');note.textContent='直式視角1使用大型機30、小型機36倍率。修改後請儲存至專案 js/fleet-variants.js，任務匯出時一併攜帶。C-130尚無模型。';box.append(note);
 for(const model of Object.keys(FleetVariants.modelSettings())){
  const label=document.createElement('label');label.style.cssText='display:block;margin:8px 0';label.append(model+' ');
  const select=document.createElement('select');select.setAttribute('aria-label',model+' 機體大小');
  select.add(new Option('大型機','large'));select.add(new Option('小型機','small'));select.value=FleetVariants.size(model);
  const status=document.createElement('span');status.setAttribute('role','status');
  select.onchange=()=>{try{FleetVariants.setSize(model,select.value);status.textContent=' 已修改，請儲存專案檔';}catch(e){status.textContent=e.message;}};
  label.append(select,status);box.append(label);
 }
 const save=document.createElement('button');save.textContent='儲存專案機型設定';save.type='button';
 const result=document.createElement('p');result.setAttribute('role','status');
 save.onclick=async()=>{

  try{
   const response=await fetch('../js/fleet-variants.js',{cache:'no-store'});
   if(!response.ok)throw Error('無法讀取專案機型設定');
   const source=await response.text();
   const pattern=/ const aircraftSettings=\{[\s\S]*?\n ?\};/;
   if(!pattern.test(source))throw Error('機型設定檔格式不符');
   const content=source.replace(pattern,' const aircraftSettings='+JSON.stringify(FleetVariants.modelSettings(),null,2)+';');
   if(!globalThis.showSaveFilePicker){
    const url=URL.createObjectURL(new Blob([content],{type:'text/javascript'}));const a=document.createElement('a');a.href=url;a.download='fleet-variants.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);result.textContent='已下載，請以此檔案更新專案 js/fleet-variants.js 後部署。';return;
   }
   const handle=await showSaveFilePicker({suggestedName:'fleet-variants.js',types:[{description:'機型設定 JavaScript',accept:{'text/javascript':['.js']}}]});
   if(handle.name!=='fleet-variants.js')throw Error('請儲存為專案 js/fleet-variants.js');
   const stream=await handle.createWritable();await stream.write(content);await stream.close();result.textContent='已寫入所選檔案，請確認位於專案 js/fleet-variants.js，重新載入後生效。';
  }catch(e){if(e.name!=='AbortError')result.textContent='儲存失敗：'+e.message;}
 };
 box.append(save,result);
 (document.querySelector('aside')||document.body).append(box);
})();

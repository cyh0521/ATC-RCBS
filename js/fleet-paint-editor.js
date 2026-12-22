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
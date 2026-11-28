import {STORAGE_KEY, DATA_VERSION, createBlank, blankExperience, blankEducation, normalizeData, getResumeSections, contactLine, validateData, reviewData, EXAMPLE, fileName} from './model.js';
import {createResumePdf} from './pdf.js';
import {TEMPLATES, COLORS, FONTS, PAGE_FORMATS, DENSITIES, appearance, partitionSections} from './design.js';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icons={
  contact:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 10v4M10 12h4"/>',
  work:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v3h4v-3"/>',
  study:'<path d="m2 9 10-5 10 5-10 5-10-5ZM6 11v6c4 3 8 3 12 0v-6M22 9v7"/>',
  check:'<path d="M14 3H5v18h14V8l-5-5ZM14 3v5h5M8 14l3 3 5-6"/>'
};
const steps=[
  {label:'Contato',icon:'contact',caption:'VAMOS NOS CONHECER',title:'O começo da sua história',description:'Conte como as pessoas podem entrar em contato com você.'},
  {label:'Objetivo',icon:'target',caption:'UM PASSO NA SUA DIREÇÃO',title:'O que você está buscando?',description:'Fale da oportunidade que deseja e de como pode contribuir.'},
  {label:'Vivências',icon:'work',caption:'TODO CAMINHO CONTA',title:'Suas experiências têm valor',description:'Trabalhos, projetos e voluntariado podem fazer parte da sua história.'},
  {label:'Formação',icon:'study',caption:'O QUE VOCÊ JÁ APRENDEU',title:'Conhecimento abre portas',description:'Inclua sua escolaridade e os cursos que têm relação com a oportunidade.'},
  {label:'Finalizar',icon:'check',caption:'SEU PRÓXIMO PASSO',title:'Seu currículo, do seu jeito',description:'Escolha um modelo, personalize o visual e revise seus dados.'}
];
let data=createBlank(), step=0, saveEnabled=false, exampleMode=false, toastTimer, saveTimer, pdfUrl;
const visited=new Set([0]);
try {
  const saved=localStorage.getItem(STORAGE_KEY);
  if(saved) {
    const parsed=JSON.parse(saved);
    if(parsed.version!==DATA_VERSION) throw new Error('Versão incompatível.');
    data=normalizeData(parsed.data); saveEnabled=true;
  }
} catch { showToast('Não foi possível abrir o rascunho salvo. Você pode começar um novo ou importar sua cópia.'); }
$('save-draft').checked=saveEnabled;
if(saveEnabled) $('save-status').textContent='Rascunho recuperado deste aparelho.';

function showToast(message) {
  clearTimeout(toastTimer); $('toast').textContent=message; $('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,6500);
}
function dialog(title,content) {
  $('dialog-title').textContent=title; $('dialog-content').innerHTML=content;
  if(!$('info-dialog').open) $('info-dialog').showModal();
}
function saveDraft() {
  if(!saveEnabled) return;
  try { localStorage.setItem(STORAGE_KEY,JSON.stringify({version:DATA_VERSION,data})); $('save-status').textContent='Rascunho salvo apenas neste aparelho.'; }
  catch { $('save-status').textContent='O navegador não permitiu salvar. Guarde uma cópia dos dados para continuar depois.'; }
}
function changed({designOnly=false}={}) {
  if(exampleMode && !designOnly) exampleMode=false;
  clearTimeout(saveTimer); saveTimer=setTimeout(saveDraft,250);
  renderPreview();
}
function getValue(path) { return path.split('.').reduce((v,k)=>v?.[k],data); }
function setValue(path,value) { const parts=path.split('.'); const last=parts.pop(); const parent=parts.reduce((v,k)=>v[k],data); parent[last]=value; }
function field(label,path,{type='text',placeholder='',help='',optional=false,max=160,rows=3,autocomplete='',disabled=false}={}) {
  const id='field-'+path, value=getValue(path)??'';
  const common=`id="${id}" data-path="${path}" name="${path}" ${path.endsWith('.year')?'inputmode="numeric"':''} ${disabled?'disabled':''} ${help?`aria-describedby="help-${path}"`:''}`;
  return `<div class="field"><label for="${id}">${label}${optional?'<span class="optional">(opcional)</span>':''}</label>${type==='textarea'?`<textarea ${common} rows="${rows}" maxlength="${max}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`:`<input ${common} type="${type}" value="${esc(value)}" maxlength="${max}" placeholder="${esc(placeholder)}" ${autocomplete?`autocomplete="${autocomplete}"`:''} ${type==='tel'?'inputmode="tel"':''}>`}${help?`<p class="field-help" id="help-${path}">${help}</p>`:''}</div>`;
}
function personalizationControls() {
  const design=appearance(data);
  const models=TEMPLATES.map(item=>`<label class="model-card"><input type="radio" name="template" data-path="template" value="${item.id}" ${data.template===item.id?'checked':''}><span class="model-thumbnail model-${item.id}" aria-hidden="true"><span class="mini-sidebar"></span><span class="mini-heading"></span><span class="mini-line"></span><span class="mini-section"></span><span class="mini-line"></span><span class="mini-line short"></span><span class="mini-section"></span><span class="mini-line"></span></span><span class="model-name">${item.name}</span><span class="model-description">${item.description}</span></label>`).join('');
  const colors=COLORS.map(item=>`<label class="color-option" style="--swatch:${item.hex}"><input type="radio" name="accent" data-path="accent" value="${item.id}" ${design.accent.id===item.id?'checked':''}><span class="color-dot" aria-hidden="true"></span><span>${item.name}</span></label>`).join('');
  const select=(label,path,items)=>`<div class="field"><label for="field-${path}">${label}</label><select id="field-${path}" data-path="${path}">${items.map(item=>`<option value="${item.id}" ${getValue(path)===item.id?'selected':''}>${item.name}</option>`).join('')}</select></div>`;
  return `<section class="personalization" aria-label="Personalizar o currículo" style="--resume-accent:${design.accent.hex}"><fieldset class="design-fieldset"><legend>Escolha seu modelo</legend><div class="models-grid">${models}</div></fieldset><fieldset class="design-fieldset"><legend>Cor de destaque</legend><div class="color-options">${colors}</div></fieldset><div class="field-row">${select('Fonte','font',FONTS)}${select('Formato da página','pageFormat',PAGE_FORMATS)}</div><div class="field-row">${select('Espaçamento','density',DENSITIES)}<div class="format-detail"><span id="page-dimensions">${design.page.dimensions}</span><span>PDF pronto para baixar</span></div></div><p class="field-help design-help">As escolhas aparecem na prévia e no PDF. Troque de modelo quando quiser.</p><button type="button" class="text-button mobile-model-preview" data-action="preview-design">Ver este modelo na prévia</button></section>`;
}
function renderStep(focus=false) {
  visited.add(step);
  const current=steps[step];
  $('steps').innerHTML=steps.map((item,index)=>`<button type="button" class="step-button ${index===step?'active':''} ${visited.has(index)?'visited':''}" data-step="${index}" ${index===step?'aria-current="step"':''} aria-label="Etapa ${index+1}: ${item.label}"><span class="step-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[item.icon]}</svg></span><span><span class="label-full">${item.label}</span><span class="label-short">${['Contato','Objetivo','Vivência','Estudos','PDF'][index]}</span></span></button>`).join('');
  $('step-caption').textContent=current.caption;
  $('step-title').textContent=current.title;
  $('step-description').textContent=current.description;
  $('step-fraction').textContent=(step+1)+' de 5';
  $('progress').setAttribute('aria-valuenow',String(visited.size));
  $('progress-fill').style.width=(visited.size/5*100)+'%';
  $('back-button').hidden=step===0;
  $('next-button').textContent=step===4?'Baixar meu currículo':'Continuar';
  if(step===0) $('fields').innerHTML=
    field('Seu nome completo','name',{placeholder:'Como você quer se apresentar?',autocomplete:'name'})+
    field('Área ou cargo de interesse','target',{placeholder:'Ex.: Auxiliar administrativo',optional:true})+
    `<div class="field-row">${field('E-mail','email',{type:'email',placeholder:'voce@email.com',autocomplete:'email'})}${field('Telefone com DDD','phone',{type:'tel',placeholder:'(85) 99999-9999',max:30,autocomplete:'tel'})}</div>`+
    '<p class="field-help contact-help">Preencha pelo menos um contato: e-mail ou telefone.</p>'+
    field('Cidade e estado','city',{placeholder:'Ex.: Fortaleza, CE',optional:true,autocomplete:'address-level2'})+
    field('LinkedIn ou portfólio','link',{placeholder:'Ex.: linkedin.com/in/seunome',optional:true,max:240,help:'Não é preciso incluir CPF, documentos ou endereço completo.'});
  if(step===1) $('fields').innerHTML=
    `<label class="check-option"><input type="checkbox" data-path="firstJob" ${data.firstJob?'checked':''}><span>Estou buscando meu primeiro emprego</span></label>`+
    field('Objetivo e apresentação','summary',{type:'textarea',max:1800,rows:6,placeholder:data.firstJob?'Conte o que você quer aprender e em qual área deseja começar.':'Apresente sua área de interesse e os conhecimentos que quer colocar em prática.',help:'Use suas próprias palavras. Se precisar, escolha um ponto de partida e adapte.'})+
    '<p class="field-label">Um ponto de partida para você</p><div class="suggestion-buttons">'+['Administrativo','Atendimento','Serviços gerais','Tecnologia'].map(area=>`<button type="button" class="chip-button" data-suggestion="${area}">${area}</button>`).join('')+'</div>'+
    `<div class="info-box"><p>${data.firstJob?'Ainda não trabalhou? Tudo bem. Na próxima etapa, você pode falar de projetos de estudo, trabalhos informais ou voluntariado.':'Dê preferência a informações que tenham relação com a vaga. Você pode criar uma versão do currículo para cada oportunidade.'}</p></div>`;
  if(step===2) {
    if(data.firstJob) { $('step-title').textContent='Você já tem uma história'; $('step-description').textContent='Projetos de estudo, trabalhos informais e voluntariado também contam.'; }
    $('fields').innerHTML=`<div class="info-box"><p>${data.firstJob?'Esta etapa é opcional. Se ainda não tiver uma vivência para contar, continue para a formação.':'Comece pela experiência mais recente. Descreva o que você fazia e, se souber, os resultados que ajudou a alcançar.'}</p></div>`+
    data.experiences.map((item,index)=>`<div class="repeater-card"><div class="repeater-heading"><strong>${data.firstJob?'Vivência':'Experiência'} ${index+1}</strong><button type="button" data-remove-experience="${index}" aria-label="Remover ${data.firstJob?'vivência':'experiência'} ${index+1}">Remover</button></div>${field(data.firstJob?'Atividade ou projeto':'Cargo ou atividade',`experiences.${index}.role`,{placeholder:data.firstJob?'Ex.: Projeto de extensão':'Ex.: Auxiliar de atendimento'})}${field('Empresa, organização ou projeto',`experiences.${index}.company`,{placeholder:'Onde essa experiência aconteceu?',optional:true})}<div class="field-row">${field('Início',`experiences.${index}.start`,{type:'month',optional:true})}${field('Fim',`experiences.${index}.end`,{type:'month',optional:true,disabled:item.current})}</div><label class="check-option"><input type="checkbox" data-path="experiences.${index}.current" ${item.current?'checked':''}><span>Continuo nesta atividade</span></label>${field('O que você fez?',`experiences.${index}.description`,{type:'textarea',max:2400,placeholder:'Descreva as principais atividades, uma por linha.',optional:true})}</div>`).join('')+(data.experiences.length<10?`<button type="button" class="add-button" data-action="add-experience">+ Adicionar ${data.firstJob?'vivência':'experiência'}</button>`:'<p class="field-help">Você pode incluir até 10 experiências.</p>');
  }
  if(step===3) $('fields').innerHTML=data.education.map((item,index)=>`<div class="repeater-card"><div class="repeater-heading"><strong>Formação ${index+1}</strong><button type="button" data-remove-education="${index}" aria-label="Remover formação ${index+1}">Remover</button></div>${field('Curso ou escolaridade',`education.${index}.course`,{placeholder:'Ex.: Ensino Médio ou nome da graduação'})}${field('Instituição',`education.${index}.institution`,{placeholder:'Nome da escola ou faculdade',optional:true})}<div class="field-row"><div class="field"><label for="field-education.${index}.status">Situação</label><select id="field-education.${index}.status" data-path="education.${index}.status">${['Cursando','Concluído','Interrompido'].map(status=>`<option ${item.status===status?'selected':''}>${status}</option>`).join('')}</select></div>${field(item.status==='Cursando'?'Previsão de conclusão':'Ano de conclusão',`education.${index}.year`,{placeholder:'Ex.: 2027',max:4,optional:true})}</div></div>`).join('')+(data.education.length<10?'<button type="button" class="add-button" data-action="add-education">+ Adicionar formação</button>':'')+
    '<h3 class="section-label">Aprendizados que complementam</h3>'+field('Cursos e certificações','courses',{type:'textarea',max:2400,optional:true,placeholder:'Ex.: Excel básico — Instituição, 2026',help:'Coloque um curso por linha. Inclua a instituição e o ano, se souber.'});
  if(step===4) $('fields').innerHTML=personalizationControls()+
    field('Suas habilidades','skills',{type:'textarea',max:2400,optional:true,placeholder:'Ex.: Organização, Excel básico, atendimento ao público',help:'Separe por vírgulas. Inclua apenas habilidades que você tem.'})+
    field('Idiomas','languages',{max:2400,optional:true,placeholder:'Ex.: Português nativo; inglês básico'})+
    '<div class="info-box"><strong>Uma última conferida</strong><ul class="review-list">'+reviewData(data).map(item=>`<li><span class="${item.done?'review-ok':'review-pending'}" aria-hidden="true">${item.done?'✓':'○'}</span><span>${item.label}</span><button type="button" data-review-step="${item.step}" class="review-edit">Revisar</button></li>`).join('')+'</ul></div><p class="download-note">Confira seus contatos e a ortografia antes de enviar. O PDF inclui apenas o que você preencheu, sem a marca do aplicativo.</p>';
  renderPreview();
  if(focus) { $('step-title').tabIndex=-1; $('step-title').focus({preventScroll:true}); if(innerWidth<=850) $('editor').scrollIntoView({block:'start',behavior:'instant'}); }
}
function renderPreview() {
  const design=appearance(data),source=exampleMode?{...EXAMPLE,template:data.template}:data;
  const sections=getResumeSections(source),paper=$('resume-preview');
  const sectionHtml=section=>`<section class="resume-section"><h4>${esc(section.title)}</h4>${section.type==='text'?`<p>${esc(section.text)}</p>`:section.items.map(item=>`<div class="resume-item">${item.title?`<strong>${esc(item.title)}</strong>`:''}${item.meta?`<span class="resume-meta">${esc(item.meta)}</span>`:''}${item.text?`<p>${esc(item.text)}</p>`:''}</div>`).join('')}</section>`;
  const emptySections='<section class="resume-section"><h4 class="resume-empty">Sua apresentação</h4><p class="resume-empty">Sua trajetória começa a ganhar forma aqui.<br>Preencha os campos para ver seu currículo.</p><div class="empty-lines" aria-hidden="true"><div class="empty-line"></div><div class="empty-line"></div><div class="empty-line short"></div></div></section><section class="resume-section"><h4 class="resume-empty">Sua formação</h4><div class="empty-lines" aria-hidden="true"><div class="empty-line"></div><div class="empty-line short"></div></div></section>';
  const identity=`<header class="resume-identity"><h3 class="${source.name.trim()?'':'resume-empty'}">${esc(source.name.trim() || 'Seu nome completo')}</h3><p class="resume-role ${source.target.trim()?'':'resume-empty'}">${esc(source.target.trim() || 'Sua área de interesse')}</p></header>`;
  paper.className=`resume-paper resume-${design.template.id} density-${design.density.id}`;
  paper.style.setProperty('--resume-accent',design.accent.hex);
  paper.style.setProperty('--resume-font',design.font.css);
  paper.style.setProperty('--resume-leading',String(design.density.leading));
  if(design.template.id==='sidebar'){
    const parts=partitionSections(sections),contacts=[source.city,source.phone,source.email,source.link].map(value=>value.trim()).filter(Boolean);
    paper.innerHTML=`<aside class="resume-sidebar"><section class="resume-section resume-contact-section"><h4>Contato</h4>${contacts.length?contacts.map(value=>`<p>${esc(value)}</p>`).join(''):'<p>Seu contato aparece aqui.</p>'}</section>${parts.sidebar.map(sectionHtml).join('')}</aside><div class="resume-main">${identity}${parts.main.length?parts.main.map(sectionHtml).join(''):emptySections}</div>`;
  }else paper.innerHTML=identity+`<p class="resume-contact ${contactLine(source)?'':'resume-empty'}">${esc(contactLine(source) || 'Sua cidade · Seu telefone · Seu e-mail')}</p>`+(sections.length?sections.map(sectionHtml).join(''):emptySections);
  $('paper-format').textContent=design.page.name+' · PDF';
  $('preview-model').textContent=design.template.name+' · '+design.font.name;
  if($('page-dimensions'))$('page-dimensions').textContent=design.page.dimensions;
  document.querySelector('.personalization')?.style.setProperty('--resume-accent',design.accent.hex);
  updatePaperSize();
  $('example-button').textContent=exampleMode?'Voltar ao meu':'Ver exemplo';
  $('example-button').setAttribute('aria-pressed',String(exampleMode));
  $('preview-status').textContent=exampleMode?'Exemplo ilustrativo · dados fictícios':'Prévia em tempo real';
}
function updatePaperSize(){
  const paper=$('resume-preview'),width=paper.parentElement.getBoundingClientRect().width;
  if(width)paper.style.minHeight=(width*appearance(data).page.height/appearance(data).page.width)+'px';
}
function setView(view) {
  const preview=view==='preview';
  document.querySelector('.workspace').classList.toggle('preview-mode',preview);
  $('show-form').classList.toggle('active',!preview); $('show-preview').classList.toggle('active',preview);
  $('show-form').setAttribute('aria-pressed',String(!preview)); $('show-preview').setAttribute('aria-pressed',String(preview));
  requestAnimationFrame(updatePaperSize);
}
function goTo(index) { step=index; setView('form'); renderStep(true); }
function showErrors(errors) {
  const first=errors[0]; goTo(first.step);
  for(const error of errors.filter(x=>x.step===first.step)) {
    const input=$('field-'+error.field);
    if(!input) continue;
    input.setAttribute('aria-invalid','true');
    const help=document.createElement('p'); help.className='field-error'; help.id='error-'+error.field; help.textContent=error.message;
    input.setAttribute('aria-describedby',[input.getAttribute('aria-describedby'),help.id].filter(Boolean).join(' '));
    input.closest('.field').append(help);
  }
  $('field-'+first.field)?.focus(); showToast(first.message);
}
async function downloadPdf(allowReplacements=false) {
  if(exampleMode) { exampleMode=false; renderPreview(); }
  const errors=validateData(data);
  if(errors.length) { if($('info-dialog').open) $('info-dialog').close(); showErrors(errors); return; }
  const button=$('next-button'); button.disabled=true; button.textContent='Preparando seu PDF…';
  try {
    const result=await createResumePdf(data,{allowReplacements});
    if(pdfUrl) URL.revokeObjectURL(pdfUrl);
    pdfUrl=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}));
    const name=fileName(data.name);
    const link=document.createElement('a'); link.href=pdfUrl; link.download=name; document.body.append(link); link.click(); link.remove();
    dialog('Seu próximo passo está na mão.',`<div class="success-icon" aria-hidden="true">✓</div><p>Seu currículo foi gerado em PDF, com ${result.pageCount===1?'1 página':result.pageCount+' páginas'}. O download foi iniciado.</p><p>Se ele não apareceu nos seus arquivos, use uma das opções abaixo.</p><div class="dialog-actions"><a class="outline-button download-link" href="${pdfUrl}" target="_blank" rel="noopener">Abrir PDF</a><a class="primary-button download-link" href="${pdfUrl}" download="${esc(name)}">Baixar novamente</a></div><p class="muted" style="margin-top:18px">Boa sorte na sua próxima oportunidade. Você pode voltar e ajustar seu currículo quando precisar.</p>`);
  } catch(error) {
    if(error.code==='UNSUPPORTED_CHARACTERS') {
      dialog('Vamos conferir alguns símbolos?',`<p>Estes caracteres não puderam ser incluídos no PDF: <strong>${esc(error.characters)}</strong>.</p><p>Você pode revisar o texto ou gerar o PDF substituindo esses caracteres por um ponto de interrogação.</p><div class="dialog-actions"><button class="outline-button" id="revise-symbols">Revisar texto</button><button class="primary-button" id="replace-symbols">Substituir e baixar</button></div>`);
      $('revise-symbols').onclick=()=>$('info-dialog').close();
      $('replace-symbols').onclick=()=>downloadPdf(true);
    } else showToast(error.message || 'Não foi possível gerar o PDF. Tente novamente.');
  } finally { button.disabled=false; button.textContent=step===4?'Baixar meu currículo':'Continuar'; }
}
$('resume-form').addEventListener('submit',event=>event.preventDefault());
$('fields').addEventListener('input',event=>{
  const input=event.target,path=input.dataset.path;
  if(!path || (input.type==='radio' && !input.checked)) return;
  if(path.endsWith('.year')) input.value=input.value.replace(/\D/g,'').slice(0,4);
  setValue(path,input.type==='checkbox'?input.checked:input.value);
  input.removeAttribute('aria-invalid');
  const error=$('error-'+path);
  if(error) { input.setAttribute('aria-describedby',(input.getAttribute('aria-describedby')||'').split(' ').filter(id=>id!==error.id).join(' ')); error.remove(); }
  changed({designOnly:['template','accent','font','pageFormat','density'].includes(path)});
  if(path==='firstJob' || path.endsWith('.current')) renderStep();
  if(path.endsWith('.status')) {
    const index=path.split('.')[1];
    const year=$('field-education.'+index+'.year');
    year.closest('.field').querySelector('label').firstChild.textContent=(input.value==='Cursando'?'Previsão de conclusão':'Ano de conclusão');
  }
});
$('fields').addEventListener('click',event=>{
  const target=event.target.closest('button'); if(!target) return;
  if(target.dataset.action==='preview-design'){setView('preview');$('preview-column').scrollIntoView({block:'start',behavior:'instant'});return;}
  if(target.dataset.reviewStep!==undefined) { goTo(+target.dataset.reviewStep); return; }
  const suggestion=target.dataset.suggestion;
  if(suggestion) {
    const area={Administrativo:'área administrativa',Atendimento:'área de atendimento ao público','Serviços gerais':'área de serviços gerais',Tecnologia:'área de tecnologia'}[suggestion];
    const value=data.firstJob?`Busco minha primeira oportunidade na ${area} para aprender na prática e contribuir com as atividades da equipe.`:`Busco uma oportunidade na ${area} para colocar meus conhecimentos em prática e contribuir com as atividades da equipe.`;
    const apply=()=>{ data.summary=value; $('field-summary').value=value; changed(); $('info-dialog').close(); showToast('Ponto de partida inserido. Adapte o texto à sua história.'); };
    if(data.summary.trim()) { dialog('Trocar sua apresentação?',`<p>O ponto de partida vai substituir a apresentação que você escreveu.</p><div class="dialog-actions"><button class="outline-button" id="keep-summary">Manter meu texto</button><button class="primary-button" id="replace-summary">Substituir texto</button></div>`); $('keep-summary').onclick=()=>$('info-dialog').close(); $('replace-summary').onclick=apply; }
    else apply();
    return;
  }
  if(target.dataset.action==='add-experience' && data.experiences.length<10) data.experiences.push(blankExperience());
  else if(target.dataset.action==='add-education' && data.education.length<10) data.education.push(blankEducation());
  else if(target.dataset.removeExperience!==undefined) data.experiences.splice(+target.dataset.removeExperience,1);
  else if(target.dataset.removeEducation!==undefined) data.education.splice(+target.dataset.removeEducation,1);
  else return;
  renderStep(); changed();
});
$('steps').addEventListener('click',event=>{ const button=event.target.closest('[data-step]'); if(button) goTo(+button.dataset.step); });
$('next-button').onclick=()=>step<4?goTo(step+1):downloadPdf();
$('back-button').onclick=()=>goTo(Math.max(0,step-1));
$('show-form').onclick=()=>setView('form'); $('show-preview').onclick=()=>setView('preview');
$('example-button').onclick=()=>{ exampleMode=!exampleMode; renderPreview(); };
$('customize-button').onclick=()=>goTo(4);
$('save-draft').onchange=event=>{
  clearTimeout(saveTimer); saveEnabled=event.target.checked;
  if(saveEnabled) saveDraft();
  else {
    try { localStorage.removeItem(STORAGE_KEY); $('save-status').textContent='Rascunho removido. Os dados ficam apenas enquanto esta página estiver aberta.'; }
    catch { $('save-status').textContent='O navegador não permitiu apagar o rascunho. Use as configurações do navegador para limpar os dados deste site.'; }
  }
};
$('backup-button').onclick=()=>{
  const bytes=JSON.stringify({application:'Currículo na Mão',version:DATA_VERSION,data},null,2);
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/json'}));
  const link=document.createElement('a'); link.href=url; link.download=fileName(data.name||'Rascunho','json'); document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),30000);
  showToast('Cópia dos dados preparada. Guarde o arquivo em um local seu para importar depois.');
};
$('import-button').onclick=()=>$('import-file').click();
$('import-file').onchange=async event=>{
  const file=event.target.files[0]; event.target.value=''; if(!file) return;
  try {
    if(file.size>150000) throw new Error('Essa cópia é maior que o limite de 150 KB. Escolha um arquivo exportado pelo aplicativo.');
    const parsed=JSON.parse(await file.text());
    if(parsed.application!=='Currículo na Mão' || parsed.version!==DATA_VERSION || !parsed.data) throw new Error('Escolha uma cópia de dados exportada pelo Currículo na Mão.');
    const incoming=normalizeData(parsed.data);
    dialog('Importar esta cópia?',`<p>A cópia de <strong>${esc(incoming.name || 'currículo sem nome')}</strong> vai substituir os campos que estão abertos. Você pode guardar uma cópia dos dados atuais antes de continuar.</p><div class="dialog-actions"><button class="outline-button" id="cancel-import">Cancelar</button><button class="primary-button" id="confirm-import">Importar dados</button></div>`);
    $('cancel-import').onclick=()=>$('info-dialog').close();
    $('confirm-import').onclick=()=>{ data=incoming; exampleMode=false; $('info-dialog').close(); goTo(0); changed(); showToast('Dados importados. Confira as informações antes de baixar o PDF.'); };
  } catch(error) { showToast(error instanceof SyntaxError?'Esse arquivo não é uma cópia válida. Escolha um arquivo JSON exportado pelo aplicativo.':error.message); }
};
$('clear-button').onclick=()=>{
  dialog('Apagar seus dados?',`<p>Isso limpa o formulário e o rascunho salvo neste aparelho. Os PDFs e as cópias que você já baixou continuam nos seus arquivos.</p><div class="dialog-actions"><button class="outline-button" id="cancel-clear">Continuar preenchendo</button><button class="primary-button" id="confirm-clear">Apagar meus dados</button></div>`);
  $('cancel-clear').onclick=()=>$('info-dialog').close();
  $('confirm-clear').onclick=()=>{
    clearTimeout(saveTimer); saveEnabled=false; $('save-draft').checked=false;
    let erased=true; try { localStorage.removeItem(STORAGE_KEY); } catch { erased=false; }
    data=createBlank(); exampleMode=false; visited.clear();
    if(pdfUrl) { URL.revokeObjectURL(pdfUrl); pdfUrl=undefined; }
    $('save-status').textContent=erased?'Dados apagados. O salvamento neste aparelho está desligado.':'Limpe os dados deste site nas configurações do navegador para remover o rascunho antigo.';
    $('info-dialog').close(); goTo(0); showToast(erased?'Formulário e rascunho apagados deste aparelho.':'Formulário limpo. O navegador não permitiu apagar o rascunho antigo.');
  };
};
$('close-dialog').onclick=()=>$('info-dialog').close();
$('info-dialog').addEventListener('click',event=>{ if(event.target===$('info-dialog')) { const r=$('info-dialog').getBoundingClientRect(); if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) $('info-dialog').close(); } });
$('how-button').onclick=()=>dialog('Uma página. Muitas possibilidades.','<ol><li><strong>Conte sua história.</strong> Preencha seus contatos, sua formação e o que deseja fazer. Você pode pular campos opcionais.</li><li><strong>Veja o currículo ganhar forma.</strong> Escolha entre quatro modelos e personalize cor, fonte e formato na etapa Finalizar. A prévia acompanha suas escolhas; no celular, toque em “Ver prévia”.</li><li><strong>Baixe e compartilhe seu PDF.</strong> Revise as informações e use “Baixar meu currículo” na etapa Finalizar.</li></ol><p>Quer continuar depois? Ative o rascunho em um aparelho seu ou use “Guardar uma cópia dos dados”.</p>');
$('about-button').onclick=()=>dialog('Tecnologia para dar o próximo passo.','<p>O <strong>Currículo na Mão</strong> nasceu para facilitar uma tarefa que pode fazer diferença na busca por uma oportunidade: montar um currículo claro pelo celular, sem cadastro e sem cobrança.</p><p>Foi pensado também para quem está procurando o primeiro emprego e quer valorizar sua formação, seus projetos e suas vivências.</p><p>Projeto independente de <strong>Pedro Henrique Alves Albuquerque</strong>, estudante de Análise e Desenvolvimento de Sistemas, com experiência em rotinas administrativas, departamento pessoal e comunicação.</p><p class="muted">Versão 1.1 · Modelos personalizáveis · Novembro de 2026</p>');
$('privacy-button').onclick=()=>dialog('Seu currículo fica com você.','<p><strong>O conteúdo do currículo é processado neste navegador.</strong> Nome, contatos, experiências e os demais campos não são enviados pelo aplicativo a um servidor.</p><p>O rascunho só é guardado no armazenamento do navegador quando você ativa “Lembrar meu currículo neste aparelho”. Em aparelhos compartilhados, deixe essa opção desligada. Você pode apagá-lo em “Apagar meus dados”.</p><p>O PDF e a cópia em JSON são criados no aparelho. Ao baixá-los ou compartilhá-los, você escolhe onde esses arquivos ficam.</p><p>O aplicativo não usa rastreadores de publicidade nem coleta estatísticas de uso. O serviço de hospedagem pode processar informações técnicas de acesso, como endereço IP e registros de conexão.</p><p class="privacy-detail">Se instalar o aplicativo, ele guarda os arquivos necessários para abrir sem internet após o primeiro acesso completo. Atualizações podem exigir uma nova conexão.</p>');
$('share-button').onclick=async()=>{
  const url=location.origin+'/';
  try {
    if(navigator.share) await navigator.share({title:'Currículo na Mão',text:'Crie seu currículo pelo celular, gratuitamente e sem cadastro.',url});
    else { await navigator.clipboard.writeText(url); showToast('Link do aplicativo copiado. Compartilhe com quem precisa.'); }
  } catch(error) { if(error.name==='AbortError') return; dialog('Compartilhe uma oportunidade.',`<p>Copie este link e envie para quem está montando um currículo:</p><div class="field"><label for="share-url">Link do aplicativo</label><input id="share-url" readonly value="${esc(url)}"></div>`); $('share-url').select(); }
};
let deferredInstall;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault(); deferredInstall=event; $('install-button').hidden=false;});
$('install-button').onclick=async()=>{ if(!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=undefined; $('install-button').hidden=true; };
window.addEventListener('appinstalled',()=>$('install-button').hidden=true);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') {clearTimeout(saveTimer); saveDraft();} });
renderStep();
if('ResizeObserver' in window)new ResizeObserver(updatePaperSize).observe(document.querySelector('.preview-surface'));
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

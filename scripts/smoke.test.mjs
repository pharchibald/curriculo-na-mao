import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createBlank,normalizeData,getResumeSections,validateData,EXAMPLE} from '../dist/model.js';
import {createResumePdf} from '../dist/pdf.js';
import {TEMPLATES,FONTS,COLORS,PAGE_FORMATS,appearanceData,partitionSections} from '../dist/design.js';
vm.runInThisContext(readFileSync(new URL('../dist/vendor/pdf-lib.min.js',import.meta.url),'utf8'));

test('a blank or invalid-contact resume cannot be downloaded',()=>{
  const errors=validateData(createBlank());
  assert.ok(errors.some(x=>x.field==='name'));
  assert.ok(errors.some(x=>x.field==='email'));
  assert.ok(errors.some(x=>x.field==='summary'));
  assert.ok(validateData({...EXAMPLE,email:'email incompleto'}).some(x=>x.field==='email'));
});
test('first-job resume works without a professional experience or e-mail',async()=>{
  const resume={...createBlank(),name:'João Gonçalves',phone:'(85) 99999-9999',firstJob:true,summary:'Busco minha primeira oportunidade.',education:[{course:'Ensino Médio',institution:'Escola Pública',status:'Concluído',year:'2025'}]};
  assert.equal(validateData(resume).length,0);
  const result=await createResumePdf(resume);
  assert.equal(result.pageCount,1);
  const pdf=await PDFLib.PDFDocument.load(result.bytes);
  assert.equal(pdf.getPageCount(),1);
});
test('resume PDF contains multiple pages for long content and supports Portuguese accents',async()=>{
  const resume=normalizeData({...EXAMPLE,name:'João José da Conceição',experiences:Array.from({length:10},(_,index)=>({...EXAMPLE.experiences[0],role:'Experiência '+(index+1),description:'Organização, comunicação e atenção às solicitações da equipe. '.repeat(30)}))});
  const result=await createResumePdf(resume);
  const pdf=await PDFLib.PDFDocument.load(result.bytes);
  assert.ok(result.pageCount>=4);
  assert.equal(pdf.getPageCount(),result.pageCount);
  assert.deepEqual(result.replacedCharacters,[]);
});
test('unsupported characters require an explicit replacement decision',async()=>{
  const resume={...EXAMPLE,summary:'Organização 🧑‍💻'};
  await assert.rejects(()=>createResumePdf(resume),error=>error.code==='UNSUPPORTED_CHARACTERS');
  const result=await createResumePdf(resume,{allowReplacements:true});
  assert.ok(result.replacedCharacters.length>0);
  assert.equal(result.pageCount,1);
});
test('normalization rejects malformed roots and bounds imported data',()=>{
  assert.throws(()=>normalizeData(null));
  assert.throws(()=>normalizeData([]));
  const data=normalizeData({name:'a'.repeat(1000),experiences:Array.from({length:50},()=>({role:'Estágio',current:'sim'})),template:'unknown'});
  assert.equal(data.name.length,160);
  assert.equal(data.experiences.length,10);
  assert.equal(data.experiences[0].current,false);
  assert.equal(data.template,'contemporary');
});
test('date ranges are validated and first-job vivences remain in the PDF content',()=>{
  const data=normalizeData({...EXAMPLE,firstJob:true,experiences:[{role:'Voluntariado',company:'Projeto comunitário',description:'Apoio em eventos.',start:'2026-10',end:'2025-01'}]});
  assert.ok(validateData(data).some(x=>x.field==='experiences.0.end'));
  assert.equal(getResumeSections(data).find(x=>x.type==='items').title,'Projetos e vivências');
});

test('old drafts retain content and receive compatible appearance defaults',()=>{
  const legacy={...EXAMPLE,template:'classic'};
  const restored=normalizeData(legacy);
  assert.equal(restored.name,legacy.name);
  assert.equal(restored.template,'classic');
  assert.equal(restored.accent,'navy');
  assert.equal(restored.pageFormat,'a4');
  assert.equal(restored.font,'sans');
  assert.deepEqual(appearanceData({template:'invalid',accent:'url(javascript:test)',font:'invalid',pageFormat:'invalid',density:'invalid'}),appearanceData());
});
test('personalization survives exporting and importing a draft',()=>{
  const original=normalizeData({...EXAMPLE,template:'sidebar',accent:'wine',font:'serif',pageFormat:'letter',density:'compact'});
  const imported=normalizeData(JSON.parse(JSON.stringify({version:1,data:original})).data);
  assert.deepEqual(imported,original);
});
test('all models and fonts produce real PDFs in the chosen paper format',async()=>{
  for(const template of TEMPLATES)for(const font of FONTS)for(const format of PAGE_FORMATS){
    const result=await createResumePdf({...EXAMPLE,template:template.id,font:font.id,pageFormat:format.id,accent:'wine'});
    const pdf=await PDFLib.PDFDocument.load(result.bytes);
    const page=pdf.getPage(0);
    assert.equal(page.getWidth(),format.width);
    assert.equal(page.getHeight(),format.height);
    assert.equal(result.template,template.id);
    assert.equal(result.pageFormat,format.id);
    assert.ok(result.pageCount>=1);
  }
});
test('sidebar grouping keeps each section exactly once',()=>{
  const sections=getResumeSections(EXAMPLE),groups=partitionSections(sections);
  assert.deepEqual(groups.sidebar.map(s=>s.id),['skills','languages','courses']);
  assert.deepEqual([...groups.main,...groups.sidebar].map(s=>s.id).sort(),sections.map(s=>s.id).sort());
});
test('compact spacing does not add pages to long resumes',async()=>{
  const resume={...EXAMPLE,experiences:Array.from({length:6},()=>({...EXAMPLE.experiences[0],description:'Atendimento e organização das atividades. '.repeat(24)}))};
  for(const template of TEMPLATES){
    const comfortable=await createResumePdf({...resume,template:template.id,density:'comfortable'});
    const compact=await createResumePdf({...resume,template:template.id,density:'compact'});
    assert.ok(compact.pageCount<=comfortable.pageCount);
  }
});
test('all sidebar colors maintain readable contrast against white text',()=>{
  const channel=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
  for(const color of COLORS){
    const values=[1,3,5].map(i=>channel(parseInt(color.hex.slice(i,i+2),16)));
    const luminance=.2126*values[0]+.7152*values[1]+.0722*values[2];
    assert.ok(1.05/(luminance+.05)>=4.5,color.name);
  }
});

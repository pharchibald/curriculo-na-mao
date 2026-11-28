import {appearanceData} from './design.js';

export const STORAGE_KEY = 'curriculo-na-mao:draft:v1';
export const DATA_VERSION = 1;

export function blankExperience() { return { role:'', company:'', start:'', end:'', current:false, description:'' }; }
export function blankEducation() { return { course:'', institution:'', status:'Cursando', year:'' }; }
export function createBlank() {
  return {name:'',target:'',email:'',phone:'',city:'',link:'',firstJob:false,summary:'',experiences:[blankExperience()],education:[blankEducation()],courses:'',skills:'',languages:'',...appearanceData()};
}
const text = (value, max=160) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,max) : '';
export function normalizeData(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('O arquivo não contém um currículo válido.');
  const result = createBlank();
  for (const key of ['name','target','email','phone','city','link']) result[key] = text(input[key], key==='phone'?30:key==='link'?240:160);
  for (const key of ['summary','courses','skills','languages']) result[key] = text(input[key], key==='summary'?1800:2400);
  result.firstJob = input.firstJob === true;
  Object.assign(result,appearanceData(input));
  if (Array.isArray(input.experiences)) result.experiences = input.experiences.slice(0,10).filter(item=>item && typeof item==='object').map(item=>({role:text(item.role),company:text(item.company),start:/^\d{4}-\d{2}$/.test(item.start)?item.start:'',end:/^\d{4}-\d{2}$/.test(item.end)?item.end:'',current:item.current===true,description:text(item.description,2400)}));
  if (Array.isArray(input.education)) result.education = input.education.slice(0,10).filter(item=>item && typeof item==='object').map(item=>({course:text(item.course),institution:text(item.institution),status:['Cursando','Concluído','Interrompido'].includes(item.status)?item.status:'Cursando',year:text(item.year,4).replace(/\D/g,'')}));
  if (!result.experiences.length) result.experiences = [blankExperience()];
  if (!result.education.length) result.education = [blankEducation()];
  return result;
}
export function monthLabel(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || '');
  if (!match || +match[2]<1 || +match[2]>12) return '';
  return ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+match[2]-1]+'/'+match[1];
}
export function getResumeSections(data) {
  const sections=[];
  if (data.summary.trim()) sections.push({id:'summary',title:'Objetivo e apresentação',type:'text',text:data.summary.trim()});
  const experiences=data.experiences.filter(x=>[x.role,x.company,x.description].some(v=>v.trim())).map(x=>({title:x.role.trim(),meta:[x.company.trim(),[monthLabel(x.start),x.current?'atual':monthLabel(x.end)].filter(Boolean).join(' – ')].filter(Boolean).join(' · '),text:x.description.trim()}));
  if(experiences.length) sections.push({id:'experiences',title:data.firstJob?'Projetos e vivências':'Experiência profissional',type:'items',items:experiences});
  const education=data.education.filter(x=>x.course.trim() || x.institution.trim()).map(x=>({title:x.course.trim(),meta:[x.institution.trim(),x.status,x.year.trim()?(x.status==='Cursando'?'Previsão: ':'')+x.year.trim():''].filter(Boolean).join(' · '),text:''}));
  if(education.length) sections.push({id:'education',title:'Formação',type:'items',items:education});
  if(data.courses.trim()) sections.push({id:'courses',title:'Cursos e certificações',type:'text',text:data.courses.trim()});
  const skills=data.skills.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
  if(skills.length) sections.push({id:'skills',title:'Habilidades',type:'text',text:skills.join(' · ')});
  if(data.languages.trim()) sections.push({id:'languages',title:'Idiomas',type:'text',text:data.languages.trim()});
  return sections;
}
export function contactLine(data) { return [data.city,data.phone,data.email,data.link].map(x=>x.trim()).filter(Boolean).join('  |  '); }
export function validateData(data) {
  const errors=[];
  if(data.name.trim().length<2) errors.push({field:'name',step:0,message:'Preencha seu nome para identificar o currículo.'});
  if(!data.email.trim() && !data.phone.trim()) errors.push({field:'email',step:0,message:'Informe pelo menos um contato: e-mail ou telefone.'});
  if(data.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.push({field:'email',step:0,message:'Confira o formato do seu e-mail.'});
  if(data.phone.trim() && (data.phone.replace(/\D/g,'').length<8 || data.phone.replace(/\D/g,'').length>15)) errors.push({field:'phone',step:0,message:'Confira o telefone, incluindo o DDD.'});
  if(!getResumeSections(data).length) errors.push({field:'summary',step:1,message:'Acrescente uma apresentação, formação, habilidade ou vivência para completar seu currículo.'});
  data.experiences.forEach((item,index)=>{
    if(item.start && item.end && !item.current && item.end<item.start) errors.push({field:`experiences.${index}.end`,step:2,message:'A data final precisa ser igual ou posterior à data inicial.'});
  });
  return errors;
}
export function reviewData(data) {
  return [
    {label:'Nome e contato',done:data.name.trim().length>1 && !!(data.email.trim() || data.phone.trim()),step:0},
    {label:'Área de interesse e apresentação',done:!!(data.target.trim() && data.summary.trim()),step:1},
    {label:data.firstJob?'Projetos e vivências (opcional)':'Experiência (opcional)',done:data.experiences.some(x=>x.role.trim() || x.company.trim() || x.description.trim()),step:2},
    {label:'Formação',done:data.education.some(x=>x.course.trim() || x.institution.trim()),step:3}
  ];
}
export function fileName(name, extension='pdf') { return 'Curriculo_'+(name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,70)||'Meu_Curriculo')+'.'+extension; }
export const EXAMPLE = {
  name:'Mariana Oliveira',target:'Assistente administrativa',email:'mariana@exemplo.com',phone:'(85) 90000-0000',city:'Fortaleza, CE',link:'',firstJob:false,
  summary:'Busco uma oportunidade na área administrativa para contribuir com a organização de processos e o atendimento ao público, colocando meus conhecimentos em prática.',
  experiences:[{role:'Auxiliar de atendimento',company:'Empresa Exemplo',start:'2024-02',end:'2025-08',current:false,description:'Atendimento a clientes, organização de documentos e apoio às atividades administrativas da equipe.'}],
  education:[{course:'Ensino Médio',institution:'Escola Exemplo',status:'Concluído',year:'2023'}],
  courses:'Excel básico — Instituição Exemplo, 2025',skills:'Organização, Atendimento ao público, Planilhas, Trabalho em equipe',languages:'Português — nativo',template:'contemporary'
};

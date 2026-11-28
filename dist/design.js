export const TEMPLATES = [
  {id:'contemporary',name:'Moderno',description:'Uma coluna com destaque de cor.'},
  {id:'classic',name:'Clássico',description:'Linhas discretas e leitura direta.'},
  {id:'elegant',name:'Elegante',description:'Cabeçalho centralizado e mais respiro.'},
  {id:'sidebar',name:'Duas colunas',description:'Contatos e habilidades na lateral.'}
];
export const COLORS = [
  {id:'teal',name:'Verde',hex:'#207875'},
  {id:'navy',name:'Azul',hex:'#244c70'},
  {id:'wine',name:'Vinho',hex:'#803e57'},
  {id:'graphite',name:'Grafite',hex:'#414955'},
  {id:'terracotta',name:'Terracota',hex:'#934d32'}
];
export const FONTS = [
  {id:'sans',name:'Sem serifa',css:'Arial, Helvetica, sans-serif',regular:'Helvetica',bold:'HelveticaBold'},
  {id:'serif',name:'Serifada',css:'"Times New Roman", Times, serif',regular:'TimesRoman',bold:'TimesRomanBold'},
  {id:'mono',name:'Monoespaçada',css:'"Courier New", Courier, monospace',regular:'Courier',bold:'CourierBold'}
];
export const PAGE_FORMATS = [
  {id:'a4',name:'A4',dimensions:'210 × 297 mm',width:595.28,height:841.89},
  {id:'letter',name:'Carta',dimensions:'216 × 279 mm',width:612,height:792}
];
export const DENSITIES = [
  {id:'comfortable',name:'Equilibrado',size:10.5,leading:1.5,sectionGap:19},
  {id:'compact',name:'Compacto',size:10,leading:1.35,sectionGap:13}
];
export function appearance(input={}) {
  const pick=(items,id)=>items.find(item=>item.id===id)||items[0];
  return {template:pick(TEMPLATES,input.template),accent:pick(COLORS,input.accent || (input.template==='classic'?'navy':'teal')),font:pick(FONTS,input.font),page:pick(PAGE_FORMATS,input.pageFormat),density:pick(DENSITIES,input.density)};
}
export function appearanceData(input={}) {
  const a=appearance(input);
  return {template:a.template.id,accent:a.accent.id,font:a.font.id,pageFormat:a.page.id,density:a.density.id};
}
export function partitionSections(sections) {
  const ids=['skills','languages','courses'];
  return {main:sections.filter(section=>!ids.includes(section.id)),sidebar:ids.flatMap(id=>sections.filter(section=>section.id===id))};
}

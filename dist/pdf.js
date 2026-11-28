import {contactLine, getResumeSections, normalizeData} from './model.js';
import {appearance, partitionSections} from './design.js';

export async function createResumePdf(input, {allowReplacements=false}={}) {
  const data=normalizeData(input), design=appearance(data);
  const {PDFDocument, StandardFonts, rgb}=globalThis.PDFLib || {};
  if(!PDFDocument) throw new Error('O gerador de PDF ainda está carregando. Aguarde um instante e tente novamente.');
  const pdf=await PDFDocument.create();
  pdf.setTitle('Currículo — '+data.name.trim());
  pdf.setAuthor(data.name.trim());
  pdf.setCreator('Currículo na Mão');
  pdf.setProducer('Currículo na Mão · pdf-lib');
  pdf.setLanguage('pt-BR');
  const regular=await pdf.embedFont(StandardFonts[design.font.regular]);
  const bold=await pdf.embedFont(StandardFonts[design.font.bold]);
  const unsupported=new Set();
  function safe(value) {
    let output='';
    for(const ch of String(value).replace(/\t/g,'    ').replace(/\r\n?/g,'\n')) {
      if(ch==='\n') {output+=ch;continue;}
      try {regular.encodeText(ch);output+=ch;} catch {unsupported.add(ch);output+='?';}
    }
    return output;
  }
  const sections=getResumeSections(data).map(section=>({...section,title:safe(section.title),text:section.text?safe(section.text):'',items:section.items?.map(item=>({title:safe(item.title),meta:safe(item.meta),text:safe(item.text)}))}));
  const name=safe(data.name.trim()), target=safe(data.target.trim()), contact=safe(contactLine(data));
  const contacts=[data.city,data.phone,data.email,data.link].map(value=>safe(value.trim())).filter(Boolean);
  if(unsupported.size && !allowReplacements) {
    const error=new Error('Alguns símbolos não são compatíveis com o PDF.');
    error.code='UNSUPPORTED_CHARACTERS'; error.characters=[...unsupported].join(' '); throw error;
  }
  const W=design.page.width,H=design.page.height,M=48,BOTTOM=51;
  const twoColumns=data.template==='sidebar',elegant=data.template==='elegant',classic=data.template==='classic';
  const sideWidth=Math.round(W*.31),mainX=twoColumns?sideWidth+28:M,mainWidth=W-mainX-(twoColumns?36:M);
  const colorHex=design.accent.hex.slice(1);
  const accent=rgb(...[0,2,4].map(i=>parseInt(colorHex.slice(i,i+2),16)/255));
  const ink=rgb(.18,.23,.28),navy=rgb(.09,.235,.329),gray=rgb(.37,.43,.48),line=rgb(.82,.87,.90),white=rgb(1,1,1);
  const bodySize=design.density.size,leading=design.density.leading,gap=design.density.sectionGap;
  const pages=[];
  function wrap(value,font,size,width) {
    const lines=[];
    for(const paragraph of value.split('\n')) {
      if(!paragraph.trim()){lines.push('');continue;}
      let current='';
      for(const word of paragraph.trim().split(/\s+/)) {
        const candidate=current?current+' '+word:word;
        if(font.widthOfTextAtSize(candidate,size)<=width){current=candidate;continue;}
        if(current){lines.push(current);current='';}
        if(font.widthOfTextAtSize(word,size)<=width){current=word;continue;}
        for(const ch of word){
          if(current && font.widthOfTextAtSize(current+ch,size)>width){lines.push(current);current='';}
          current+=ch;
        }
      }
      if(current)lines.push(current);
    }
    return lines;
  }
  const continuedLines=wrap(name,bold,9.5,mainWidth);
  const continuedHeight=continuedLines.length*13+19;
  function pageAt(index) {
    while(pages.length<=index){
      const page=pdf.addPage([W,H]),n=pages.length;pages.push(page);
      if(twoColumns) page.drawRectangle({x:0,y:0,width:sideWidth,height:H,color:accent});
      else if(!classic && !elegant) page.drawRectangle({x:0,y:H-7,width:W,height:7,color:accent});
      if(n>0){
        let y=H-M;
        for(const row of continuedLines){page.drawText(row,{x:mainX,y:y-9.5,font:bold,size:9.5,color:navy});y-=13;}
        page.drawLine({start:{x:mainX,y:y-7},end:{x:mainX+mainWidth,y:y-7},color:line,thickness:.7});
      }
    }
    return pages[index];
  }
  function flow({x=mainX,width=mainWidth,side=false}={}){return {x,width,side,index:0,y:H-(side?43:M)};}
  function ensure(f,height){if(f.y-height<BOTTOM){f.index++;f.y=H-(f.side?43:M+continuedHeight);pageAt(f.index);}}
  function write(f,value,{font=regular,size=f.side?bodySize-1:bodySize,color=f.side?white:ink,lineHeight=size*leading,spaceAfter=0,align='left'}={}){
    for(const row of wrap(value,font,size,f.width)){
      ensure(f,lineHeight);
      const x=align==='center'?f.x+(f.width-font.widthOfTextAtSize(row,size))/2:f.x;
      if(row)pageAt(f.index).drawText(row,{x,y:f.y-size,font,size,color});
      f.y-=lineHeight;
    }
    f.y-=spaceAfter;
  }
  function rule(f,{color=line,spaceAfter=18,short=false}={}){
    ensure(f,8);
    const x=short?f.x+f.width/2-35:f.x;
    pageAt(f.index).drawLine({start:{x,y:f.y},end:{x:short?x+70:f.x+f.width,y:f.y},color,thickness:.8});
    f.y-=spaceAfter;
  }
  function section(f,s){
    const size=classic&&!f.side?11:9.3,title=classic&&!f.side?s.title:s.title.toUpperCase();
    ensure(f,wrap(title,bold,size,f.width).length*14+33);
    write(f,title,{font:bold,size,color:f.side?white:accent,lineHeight:14,spaceAfter:classic?5:8,align:elegant&&!f.side?'center':'left'});
    if(classic&&!f.side)rule(f,{spaceAfter:10});
    if(s.type==='text')write(f,s.text,{spaceAfter:gap});
    else{
      for(const item of s.items){
        ensure(f,48);
        if(item.title)write(f,item.title,{font:bold,size:bodySize+.5,color:navy,lineHeight:(bodySize+.5)*leading,spaceAfter:2});
        if(item.meta)write(f,item.meta,{size:bodySize-1,color:gray,lineHeight:(bodySize-1)*leading,spaceAfter:4});
        if(item.text)write(f,item.text,{spaceAfter:5});
        f.y-=gap*.6;
      }
      f.y-=5;
    }
  }
  const main=flow();pageAt(0);
  write(main,name,{font:bold,size:twoColumns?23:elegant?27:24,color:elegant?accent:navy,lineHeight:twoColumns?28:31,spaceAfter:7,align:elegant?'center':'left'});
  if(target)write(main,target,{font:bold,size:12,color:accent,lineHeight:18,spaceAfter:10,align:elegant?'center':'left'});
  if(!twoColumns && contact)write(main,contact,{size:9.5,color:gray,lineHeight:14,spaceAfter:elegant?17:13,align:elegant?'center':'left'});
  rule(main,{color:elegant?accent:line,spaceAfter:elegant?26:20,short:elegant});
  if(twoColumns){
    const parts=partitionSections(sections),side=flow({x:23,width:sideWidth-46,side:true});
    if(contacts.length){
      write(side,'CONTATO',{font:bold,size:9.3,lineHeight:14,spaceAfter:10});
      contacts.forEach(value=>write(side,value,{size:bodySize-1,lineHeight:(bodySize-1)*leading,spaceAfter:8}));
      side.y-=14;
    }
    parts.sidebar.forEach(item=>section(side,item));
    parts.main.forEach(item=>section(main,item));
  }else sections.forEach(item=>section(main,item));
  if(pages.length>1)pages.forEach((page,index)=>{
    const label=(index+1)+' / '+pages.length;
    page.drawText(label,{x:W-M-regular.widthOfTextAtSize(label,8),y:27,font:regular,size:8,color:gray});
  });
  return {bytes:await pdf.save(),pageCount:pages.length,replacedCharacters:[...unsupported],pageFormat:design.page.id,template:data.template};
}

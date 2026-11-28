# Currículo na Mão

**[Acesse o aplicativo publicado](https://curriculo-na-mao-ph.citrusiris2048.chatgpt.site)** · Versão 1.1

Aplicativo gratuito para ajudar pessoas a criar currículos pelo celular e baixar um PDF com texto selecionável. Projeto de Pedro Henrique Alves Albuquerque.

## Problema e público

Criar e organizar um currículo pode ser uma barreira para quem procura trabalho, especialmente no primeiro emprego e quando só tem acesso ao celular. O aplicativo reúne preenchimento guiado, prévia e exportação em um fluxo sem cadastro.

## O que funciona nesta versão

- Cinco etapas: contato, objetivo, vivências, formação e finalização.
- Primeiro emprego: espaço para projetos e voluntariado, com sugestões de objetivo que podem ser editadas.
- Quatro modelos: Moderno, Clássico, Elegante e Duas colunas, com miniaturas e prévia em tempo real.
- Cinco cores, três famílias tipográficas, espaçamento equilibrado ou compacto e formatos A4 ou Carta. O PDF respeita as escolhas e cria novas páginas quando necessário.
- PDF gerado no navegador; nenhum campo do currículo é enviado a uma API.
- Rascunho opcional no aparelho, exportação/importação de dados em JSON e exclusão do rascunho.
- Interface responsiva, navegação por teclado, rótulos de formulário, estados de erro e diálogo de confirmação para substituir ou apagar dados.
- Manifesto PWA, ícones e service worker para usar os arquivos já carregados sem conexão.
- Exemplo fictício separado dos dados do usuário, sem preencher o formulário nem ser incluído automaticamente no PDF.

## Arquitetura

HTML, CSS e módulos JavaScript nativos, sem etapa de compilação. `dist/model.js` concentra normalização, validação e estrutura do currículo. `dist/design.js` define os modelos, as opções visuais permitidas e a distribuição das seções entre colunas. `dist/pdf.js` cuida da paginação e geração do PDF com a biblioteca pdf-lib 1.17.1, distribuída localmente sob licença MIT. `dist/app.js` controla a interface e o armazenamento optativo. A hospedagem é estática; o app não exige banco de dados.

Na versão 1.1, os rascunhos e arquivos JSON da primeira versão continuam compatíveis. A aparência é armazenada junto com os dados quando o usuário ativa o salvamento ou exporta uma cópia. No modelo de duas colunas, contato, habilidades, idiomas e cursos ficam na lateral; apresentação, vivências e formação ficam na coluna principal. As duas colunas têm paginação própria para evitar cortar conteúdo longo.

Escolha intencional para o MVP: o benefício principal é criar o documento. Evitar contas e armazenamento de currículos no servidor reduz a barreira de uso e a quantidade de dados pessoais mantidos pelo projeto.

## Executar e verificar

Sirva `dist/` com um servidor HTTP estático. O manifesto e o service worker exigem HTTPS em produção ou localhost no desenvolvimento.

```sh
python3 -m http.server 8000 --directory dist
npm run check
npm test
```

Os testes usam a cópia local da pdf-lib e não exigem instalar dependências. Verificam campos essenciais, primeiro emprego, acentos, múltiplas páginas, caracteres não suportados, datas e importações malformadas, além das combinações de modelos, fontes e papel, compatibilidade com rascunhos anteriores, persistência da personalização e contraste das cores. A verificação no navegador cobre preenchimento, visualização móvel, troca de aparência, PDF, rascunho, importação e exclusão. Na atualização 1.1 também foram inspecionados 28 PDFs com conteúdo de exemplo e conteúdo longo, conferindo a extração de texto e os limites de cada página.

## Limites atuais

- Não envia candidaturas, não integra sites de emprego e não garante contratações.
- Não há sincronização entre dispositivos. A cópia em JSON permite transportar um rascunho manualmente.
- A fonte padrão do PDF cobre português e caracteres ocidentais. Símbolos fora dessa cobertura exigem revisão ou substituição explícita, em vez de falhar silenciosamente.
- A prévia é uma representação compacta; a quebra de página final é feita pelo gerador de PDF.
- Instalação e uso offline dependem do navegador e de um primeiro carregamento completo. Atualizações e mecanismos de acesso da hospedagem podem exigir conexão.
- Não há analytics, contagem de usuários ou números de impacto nesta versão.

## Piloto comunitário proposto

1. Convidar de 5 a 10 pessoas que estejam buscando trabalho para testar voluntariamente. Divulgar o link somente depois de liberar o acesso público.
2. Pedir que criem um currículo no próprio aparelho. Não solicitar cópias dos currículos para medir o teste.
3. Com consentimento, anotar se concluíram o PDF, tempo aproximado, dificuldades e sugestões. Registrar apenas o necessário, sem contatos ou conteúdo do currículo.
4. Corrigir os pontos de maior atrito e documentar antes/depois em um estudo de caso.
5. Informar somente resultados realmente observados, distinguindo sessões de teste, pessoas e PDFs gerados. Não atribuir contratações ao aplicativo sem evidência.

## Como apresentar em entrevista

“Criei o Currículo na Mão para facilitar a montagem de currículos pelo celular, principalmente para quem busca o primeiro emprego. Transformei a necessidade em um fluxo guiado, implementei a prévia e a geração de PDF com várias páginas e cuidei para que os dados fossem processados no próprio navegador. Minha experiência em departamento pessoal ajudou a definir os campos. O próximo passo é validar o uso com pessoas da comunidade e melhorar os pontos em que tiverem dificuldade.”

Após o piloto, atualizar a fala com o número real de participantes, o que foi observado e as mudanças realizadas. O código foi desenvolvido com apoio de IA; a apresentação deve deixar claras as partes que Pedro estudou, testou e consegue explicar e manter.

## Referências técnicas

- [MDN: instalação de PWAs](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- [pdf-lib: documentação oficial](https://pdf-lib.js.org/)

## Licença

Código do projeto sob licença MIT. A biblioteca pdf-lib mantém sua própria licença em `dist/vendor/pdf-lib.LICENSE.md`.

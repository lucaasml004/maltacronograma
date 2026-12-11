# Malta Cronograma

Agenda pública da Malta Roleplay, em português de Portugal e no fuso Europe/Lisbon.

- Eventos grandes com imagens, eventos diários e festas.
- Assaltos numa aba separada, com duas vagas a cada 30 minutos, das 17h30 às 23h30.
- Exportação de cada aba para PNG Full HD (1920 × 1080).
- Firebase Firestore para agenda, catálogo e permissões.
- Firebase Authentication para e-mail e palavra-passe.
- Conta principal gere acessos por e-mail; colaboradores recebem uma ou várias áreas: Interação (eventos/festas), Assaltos (cronograma e ranking) e ORGs (facções e guerras).
- Rankings públicos de facções, guerras e assaltos, com gestão separada por equipa.
- Catálogo guarda automaticamente os nomes ao publicar uma agenda.
- Sugestões aleatórias usam o catálogo e ficam em rascunho até guardar. Não alteram assaltos.

## Experiência Malta 3D

A abertura tem duas cenas ligadas pelo scroll nativo. O símbolo Malta extrudido atravessa a composição, gira uma volta completa, reage ao ponteiro e recebe reflexos de ambiente. Interação usa iluminação rosa/vermelha, Assaltos usa tons quentes e Rankings usa violeta. A mesma cena é mantida ao trocar de área.

O link da abertura e o atalho de teclado para conteúdo permitem ir diretamente aos cronogramas ou rankings. O botão **Reduzir movimento** simplifica a abertura para uma cena estática; a preferência de movimento reduzido do sistema faz o mesmo automaticamente. Sem WebGL ou durante perda de contexto, uma alternativa vetorial mantém a identidade visível. O render fica suspenso fora da abertura e com o separador oculto, e a resolução/taxa de desenho são limitadas em dispositivos menores.

O modelo anterior em `components/malta-scene.tsx` foi preservado; a experiência atual usa `components/malta-world.tsx`, `components/immersive-intro.tsx`, `lib/malta-motion.ts` e `app/immersive.css`. As APIs, as permissões e os dados permanecem independentes da apresentação.

## Executar localmente

Requer Node.js 24 e npm.

1. Executar npm ci.
2. Criar .dev.vars com as variáveis do exemplo.
3. Ativar Authentication > E-mail/palavra-passe no Firebase Console.
4. Definir FIREBASE_OWNER_EMAIL com o e-mail do administrador principal.
5. Executar npm run dev -- --host 127.0.0.1 --port 3000.
6. No localhost, escolher Configurar conta principal e definir a palavra-passe.

A configuração inicial só funciona em desenvolvimento ou na pré-visualização local com a flag privada FIREBASE_LOCAL_SETUP, com host localhost/127.0.0.1, e fica bloqueada depois de criar a conta principal. O e-mail deve coincidir com FIREBASE_OWNER_EMAIL.

## Firebase e segurança

A aplicação usa APIs REST do Firebase pelo servidor, compatíveis com Cloudflare Workers. A credencial de conta de serviço pertence exclusivamente ao servidor. Nunca colocar credenciais em public/, no código cliente ou no Git.

Variáveis privadas:
- FIREBASE_SERVICE_ACCOUNT_BASE64: JSON da conta de serviço codificado em base64 (base64 não é encriptação).
- FIREBASE_API_KEY: chave Web do mesmo projeto Firebase.
- FIREBASE_PROJECT_ID: identificador do projeto.
- FIREBASE_OWNER_EMAIL: e-mail autorizado para a configuração inicial.

As regras do Firestore devem negar todo o acesso direto do cliente; a API do servidor usa a conta de serviço e verifica as permissões em cada operação. As sessões usam cookies HttpOnly e SameSite=Strict, com Secure em HTTPS. Pedidos de escrita verificam a origem.

Coleções:
- users/{uid}: e-mail e permissões; nunca guarda palavras-passe.
- system/owner: UID da conta principal.
- days/{AAAA-MM-DD}/entries/{tipo_hora_vaga}: agenda, imagens e metadados.
- catalog/{hash}: nomes reutilizáveis de eventos diários, eventos grandes e festas.
- rankings/{factions|wars|raids}/factions/{hash}: pontuação oficial, observação e metadados privados de atualização.

## Hierarquia e rankings

A navegação pública reúne as classificações na aba **ORGs**, com Ranking de Facções, Ranking de Guerras e Ranking de Assaltos. Cada categoria mostra um pódio de três posições e a tabela completa; empates partilham a posição e vagas vazias aparecem por conquistar.

Na conta principal, **Gerir acessos → Novo acesso** abre um formulário de e-mail, palavra-passe inicial e cartões das áreas de edição. A lista permite pesquisar e-mails e gerir cada colaborador. As permissões só mudam ao clicar em **Guardar acessos**; desativar, alterar a palavra-passe e apagar ficam nas opções da conta.

O administrador principal é o único que cria contas e atribui permissões. No painel **Gerir acessos**, cada e-mail pode receber:

- **Interação:** editar eventos, festas e catálogo de nomes.
- **Assaltos:** editar o cronograma de assaltos e a classificação dos assaltos.
- **ORGs:** gerir o ranking de facções e os pontos de guerras. Não concede acesso aos cronogramas nem ao ranking de assaltos.

As permissões são verificadas no servidor em todos os pedidos de escrita. Contas antigas conservam eventos/assaltos; `orgs` ausente equivale a falso. O principal mantém acesso a todas as áreas. Visitantes continuam a consultar agendas e classificações públicas sem editar.

Na aba **Rankings**, a equipa autorizada ativa o modo de edição e adiciona uma facção ou altera o total de pontos e uma observação pública obrigatória. Cada ranking é independente. Pontuações iguais partilham a posição. Nomes iguais com diferenças de maiúsculas ou espaços identificam a mesma facção dentro do ranking. Uma alteração concorrente é recusada; o preenchimento do editor é mantido para consulta antes de reabrir a versão atual.

Não há resultados de exemplo nem pontuação automática: agendar um assalto não conta como vitória. Os totais são introduzidos pela equipa responsável; fórmulas automáticas, temporadas e critérios específicos de pontuação dependem da definição do dono. Os identificadores de quem editou ficam apenas no servidor.

Guardar uma agenda usa um commit atómico com versões dos documentos para detetar edições simultâneas. As imagens dos eventos grandes são comprimidas antes do envio e limitadas para respeitar o limite por documento do Firestore.

## Verificações

- npm test: testes do gerador e da proteção da API; o localhost deve estar ativo para os testes de acesso.
- node node_modules/typescript/bin/tsc --noEmit --incremental false
- npm run build
- node --test tests/rankings.test.mjs tests/rankings-api.test.mjs: regras, separação real dos handlers por equipa, validação, privacidade e conflitos, com Firebase simulado e sem dados reais.

## Publicação

A configuração Sites permanece em .openai/hosting.json. Antes de publicar, definir as mesmas variáveis como segredos no ambiente de alojamento. A configuração inicial de dono nunca está disponível em produção; a conta deve ser configurada no ambiente local antes da publicação.

O estado de ligação a serviços externos deve ser validado na instalação: registar uma aplicação Web e criar o Firestore não inicializa automaticamente o Authentication.

## Pré-visualização compilada

Depois de compilar, executar npm run preview para abrir http://localhost:3000.
O servidor de entrada aceita apenas endereços de loopback, encaminha os pedidos para o Worker local e mantém a verificação de origem nos pedidos de escrita. As credenciais locais são carregadas numa pasta ignorada pelo Git em .sites-runtime/preview.

O cabeçalho inclui uma cena WebGL com Three.js, carregada após a página. O símbolo da Malta tem geometria extrudida, materiais, luzes e órbitas. A imagem original permanece disponível como alternativa se WebGL não funcionar. A animação respeita a preferência por movimento reduzido e pausa fora da área visível.

O comando node scripts/test-database.mjs valida criação, leitura, atualização, conflitos e acesso público usando registos temporários, removidos no final. O Firebase Authentication tem de estar inicializado antes de criar a conta principal.

## Staff

A aba Staff re?ne 17 pastas em Staff e ORGs e Legal, com avalia??es mensais. Assiduidade (%) e recrutamentos feitos são comuns; CH inclui chamados e avaliação (0–5). REC usa o recrutamento comum sem duplicação. AJ e Influenciadores t?m critérios específicos por confirmar. A pontuação manual opcional (0–100) ordena o ranking enquanto se definem os pesos; campos vazios ficam pendentes e empates partilham posição. Apenas a conta principal em modo de edição gere estas avalia??es. A consulta ? pública, incluindo observações. Dados em `staff/{pasta}/months/{AAAA-MM}/members/{hashDoNome}`, com versões para impedir sobrescritas concorrentes.

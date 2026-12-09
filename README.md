# Malta Cronograma

Agenda pública da Malta Roleplay, em português de Portugal e no fuso Europe/Lisbon.

- Eventos grandes com imagens, eventos diários e festas.
- Assaltos numa aba separada, com duas vagas a cada 30 minutos, das 17h30 às 23h30.
- Exportação de cada aba para PNG Full HD (1920 × 1080).
- Firebase Firestore para agenda, catálogo e permissões.
- Firebase Authentication para e-mail e palavra-passe.
- Conta principal gere acessos; contas delegadas podem editar eventos/festas, assaltos, ou ambos.
- Catálogo guarda automaticamente os nomes ao publicar uma agenda.
- Sugestões aleatórias usam o catálogo e ficam em rascunho até guardar. Não alteram assaltos.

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

Guardar uma agenda usa um commit atómico com versões dos documentos para detetar edições simultâneas. As imagens dos eventos grandes são comprimidas antes do envio e limitadas para respeitar o limite por documento do Firestore.

## Verificações

- npm test: testes do gerador e da proteção da API; o localhost deve estar ativo para os testes de acesso.
- node node_modules/typescript/bin/tsc --noEmit --incremental false
- npm run build

## Publicação

A configuração Sites permanece em .openai/hosting.json. Antes de publicar, definir as mesmas variáveis como segredos no ambiente de alojamento. A configuração inicial de dono nunca está disponível em produção; a conta deve ser configurada no ambiente local antes da publicação.

O estado de ligação a serviços externos deve ser validado na instalação: registar uma aplicação Web e criar o Firestore não inicializa automaticamente o Authentication.

## Pré-visualização compilada

Depois de compilar, executar npm run preview para abrir http://localhost:3000.
O servidor de entrada aceita apenas endereços de loopback, encaminha os pedidos para o Worker local e mantém a verificação de origem nos pedidos de escrita. As credenciais locais são carregadas numa pasta ignorada pelo Git em .sites-runtime/preview.

O cabeçalho inclui uma cena WebGL com Three.js, carregada após a página. O símbolo da Malta tem geometria extrudida, materiais, luzes e órbitas. A imagem original permanece disponível como alternativa se WebGL não funcionar. A animação respeita a preferência por movimento reduzido e pausa fora da área visível.

O comando node scripts/test-database.mjs valida criação, leitura, atualização, conflitos e acesso público usando registos temporários, removidos no final. O Firebase Authentication tem de estar inicializado antes de criar a conta principal.

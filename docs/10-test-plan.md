<a name="test-plan"></a>

# 10. Plano de Testes

_Esta seção apresenta o plano de testes do UniCarona: o que é testado, em que nível, com quais ferramentas e em que ambiente, os casos de teste de cada funcionalidade com o teste automatizado que os executa, os resultados da última execução e as lacunas conhecidas._

> **Versão de 09/12/2026.** Cobre os 41 requisitos funcionais da seção 4.1 e os seis requisitos não funcionais da seção 4.2, nas três partes do sistema: a API (back-end), o painel web e o aplicativo Android (front-end). A matriz técnica completa, requisito por arquivo de teste, e o histórico das revisões de cobertura estão em `Codigo/docs/testes.md`.

## 10.1. Objetivo

Garantir que cada requisito funcional implementado se comporta como descrito na seção 4 e que as regras de maior risco do negócio continuam valendo a cada mudança no código. As regras que recebem atenção especial são:

- **pagamento:** a cobrança PIX gerada na aprovação, o prazo de 15 minutos, a liberação da vaga e o estorno automático (RF022 a RF026);
- **vagas:** nunca aprovar ou reservar mais passageiros do que o número de vagas, mesmo com pedidos simultâneos (RF016 e RF018);
- **acesso:** cada pessoa só vê e altera os próprios dados, caronas e solicitações;
- **execução da corrida:** início, fim, acompanhamento ao vivo e cancelamento automático por ausência do motorista (RF030 a RF032 e RF039).

Os testes não são uma fase separada: cada funcionalidade é entregue com os seus testes no mesmo PR, e o CI do GitHub Actions roda os testes dos três projetos a cada push. Um PR só é mergeado com o CI aprovado.

## 10.2. Escopo

**Em escopo:** todas as funcionalidades da seção 4.1, em todas as camadas em que existem. O painel web não tem busca, solicitação, pagamento, trajeto nem a avaliação do motorista pelo passageiro (essas funções existem só no aplicativo), então esses requisitos são testados na API e no mobile.

| Funcionalidade                         | Requisitos                          | Camadas testadas                               |
| -------------------------------------- | ----------------------------------- | ---------------------------------------------- |
| Conta e autenticação                   | RF001 a RF006                       | API, web e mobile                              |
| Permissões do aparelho                 | RF007 a RF009                       | API (dispositivos e foto), web (foto) e mobile |
| Carteira de recebimento                | RF010                               | API, web e mobile                              |
| Anúncio de carona                      | RF011 a RF013                       | API, web e mobile                              |
| Busca e perfis                         | RF014, RF015 e RF017                | API e mobile                                   |
| Solicitação de vaga                    | RF016 e RF018 a RF021               | API e mobile                                   |
| Pagamento PIX e estorno                | RF022 a RF026                       | API e mobile                                   |
| Notificações                           | RF025, RF027 a RF029, RF040 e RF041 | API e mobile                                   |
| Execução da corrida e trajeto ao vivo  | RF030 a RF032                       | API e mobile                                   |
| Cancelamento por ausência do motorista | RF039 e RF040                       | API e mobile                                   |
| Avaliação                              | RF033 e RF034                       | API, web (RF034) e mobile                      |
| Histórico de caronas                   | RF035 e RF036                       | API, web e mobile                              |
| Painel de métricas                     | RF037 e RF038                       | API, web e mobile                              |
| Requisitos não funcionais              | RNF001 a RNF006                     | API e mobile                                   |

**Fora do escopo dos testes automatizados:** a aparência visual das telas (cores, posições, textos cortados), o comportamento nativo do Android (câmera, GPS, entrega real das notificações push) e as chamadas reais ao Asaas, ao Firebase e ao Supabase. Essas partes são conferidas no teste manual no celular antes de cada release (seção 10.3.1) e na avaliação da arquitetura (seção 9).

## 10.3. Estratégia

### 10.3.1. Níveis de teste

| Nível             | O que verifica                                                                                                                          | Onde                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Unitário          | Uma função ou classe isolada, com as dependências simuladas (regras de validação, cálculo de valores, adaptadores de serviços externos) | API, web e mobile               |
| Integração da API | A rota HTTP inteira: requisição, autenticação, regra de negócio, banco de dados e resposta, com o banco real em memória                 | API (`*.integration.spec.ts`)   |
| Componente e tela | A tela renderizada e operada como um usuário (digitar, tocar, esperar a resposta), com a API simulada                                   | Web (`*.nuxt.test.ts`) e mobile |
| Ponta a ponta     | A API publicada com o banco de verdade, pelo HTTP                                                                                       | API (`test/*.e2e-spec.ts`)      |
| Carga             | O tempo de resposta da busca com 20 usuários simultâneos                                                                                | API (`test/load`, com k6)       |
| Manual no celular | O caminho principal do aplicativo instalado num aparelho real, ligado à API publicada e ao sandbox do Asaas                             | Antes de cada release (seção 8) |

Cada teste novo das revisões de cobertura foi conferido com uma **mutação**: o código coberto foi quebrado de propósito e o teste precisou falhar. Isso garante que o teste pega o erro que descreve, e não só aumenta a porcentagem de cobertura.

### 10.3.2. Ferramentas por projeto

| Projeto | Ferramentas                                      | Como os testes rodam                                                                                                                                                                                                                                                                   |
| ------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API     | Vitest, Supertest, PGlite com PostGIS, k6        | Os testes de integração sobem a API NestJS e usam um PostgreSQL com PostGIS em memória (PGlite), sem banco externo. Asaas, RabbitMQ e Firebase são substituídos por versões falsas, e os adaptadores reais desses serviços têm testes próprios com o `fetch` ou o `amqplib` simulados. |
| Web     | Vitest, `@nuxt/test-utils`, `happy-dom`          | O projeto `unit` testa bibliotecas, composables e o proxy da API no Node. O projeto `nuxt` monta páginas e componentes no ambiente do Nuxt, com o roteador de verdade.                                                                                                                 |
| Mobile  | Jest (`jest-expo`), React Native Testing Library | As telas são renderizadas em memória, sem celular nem emulador. Os módulos nativos (mapa, câmera, notificações, localização) e a API são substituídos por mocks.                                                                                                                       |

### 10.3.3. Como rodar

Em cada projeto (`Codigo/api`, `Codigo/web` ou `Codigo/mobile`):

```bash
npm test           # todos os testes
npm run test:cov   # os testes com o relatório de cobertura em coverage/index.html
```

Para rodar um arquivo só, por exemplo os testes de avaliação da API: `npx vitest run src/ratings` em `Codigo/api`.

## 10.4. Ambiente e dados de teste

- **Banco:** cada arquivo de integração da API cria um PostgreSQL novo em memória (`Codigo/api/src/testing/test-database.ts`), aplica todas as migrações e apaga tudo ao terminar. Os testes não tocam no banco de produção.
- **Dados:** cada teste cria os próprios usuários, carteiras, caronas e solicitações com dados fictícios (e-mails `.edu.br` inventados, CPFs válidos gerados para teste), então a ordem de execução não importa.
- **Serviços externos:** o Asaas, o RabbitMQ, o Firebase, o LocationIQ e o Supabase Realtime são substituídos por versões falsas em `Codigo/api/src/testing/`, que permitem simular falhas, demora e respostas fora do comum. Os dois testes de mensageria que usam um RabbitMQ de verdade só rodam com a variável `AMQP_TEST_URL` definida e aparecem como ignorados sem ela.
- **Tempo:** prazos como os 15 minutos do PIX, o lembrete de 10 minutos e o cancelamento por ausência usam um relógio controlado pelo teste, sem esperar o tempo real.
- **CI:** o GitHub Actions roda `format:check`, `lint`, `typecheck` e `test` de cada projeto alterado a cada push.

## 10.5. Critérios de aceite

- Todos os testes dos três projetos passam no CI antes do merge.
- Cada requisito funcional implementado tem pelo menos um caso de teste automatizado, na API quando a regra é do servidor.
- Os casos de pagamento, vagas e acesso aos dados (seção 10.1) passam sem exceção.
- Lacunas conhecidas ficam registradas na seção 10.8, com o motivo.

## 10.6. Casos de teste

Cada caso aponta para o teste automatizado que o executa, no formato `arquivo › nome do teste`. Os nomes dos testes ficam em inglês, como estão no código. Quando o teste é parametrizado (`it.each`), o nome traz o marcador (`%s`, `%i`, `%j`) e o caso roda uma vez para cada valor.

Prefixos dos caminhos:

| Prefixo | Caminho              |
| ------- | -------------------- |
| `API/`  | `Codigo/api/src/`    |
| `WEB/`  | `Codigo/web/app/`    |
| `MOB/`  | `Codigo/mobile/src/` |

A coluna **Resultado** traz o resultado na execução da seção 10.7.

### 10.6.1. Conta e autenticação

| ID     | Requisito | Cenário                                   | Resultado esperado                                          | Nível      | Teste automatizado                                                                                                     | Resultado |
| ------ | --------- | ----------------------------------------- | ----------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-001 | RF001     | Cadastro completo com foto de perfil      | Conta criada com os dados e a foto                          | Integração | `API/users/users.integration.spec.ts › registers a user with a profile photo`                                          | Passou    |
| CT-002 | RF001     | Cadastro com e-mail ou CPF já usados      | Resposta 409, sem criar outra conta                         | Integração | `API/users/users.integration.spec.ts › answers 409 for a CPF already registered, even with another e-mail`             | Passou    |
| CT-003 | RF001     | Formulário de cadastro incompleto no app  | Botão desabilitado até o formulário inteiro ficar válido    | Tela       | `MOB/__tests__/sign-up-screen.test.tsx › keeps the button disabled until the whole form is valid`                      | Passou    |
| CT-004 | RF003     | E-mail que não termina em `.edu.br`       | Cadastro recusado                                           | Integração | `API/users/users.integration.spec.ts › rejects %s, which does not end in .edu.br`                                      | Passou    |
| CT-005 | RF003     | E-mail acadêmico digitado no cadastro web | E-mail confirmado; outros recusados ao sair do campo        | Tela       | `WEB/pages/__tests__/cadastro.nuxt.test.ts › confirms an academic e-mail and refuses others after leaving the field`   | Passou    |
| CT-006 | RF002     | Login no web                              | Tokens só em cookies HttpOnly, nunca no corpo da resposta   | Integração | `API/auth/auth.integration.spec.ts › web: sets HttpOnly cookies and never returns the tokens in the body`              | Passou    |
| CT-007 | RF002     | Senha errada ou e-mail inexistente        | O mesmo erro 401 genérico nos dois casos                    | Integração | `API/auth/auth.integration.spec.ts › answers the same generic 401 for %s`                                              | Passou    |
| CT-008 | RF002     | Sexta tentativa de login no mesmo minuto  | Tentativa bloqueada                                         | Integração | `API/auth/auth.integration.spec.ts › blocks the 6th attempt for the same e-mail within a minute`                       | Passou    |
| CT-009 | RF002     | Login pelo app com credenciais erradas    | Aviso na tela, mantendo o que foi digitado                  | Tela       | `MOB/__tests__/login-screen.test.tsx › warns about wrong credentials in a toast and keeps what was typed`              | Passou    |
| CT-010 | RF004     | Logout no app                             | Sessão revogada; os dois tokens param de funcionar          | Integração | `API/auth/auth.integration.spec.ts › mobile: revokes the session, so both tokens stop working at once`                 | Passou    |
| CT-011 | RF004     | Sair da conta no web                      | Sessão encerrada e volta para o login                       | Tela       | `WEB/components/profile/__tests__/AccountActionsCard.nuxt.test.ts › ends the session, confirms it and opens the login` | Passou    |
| CT-012 | RF005     | Exclusão da conta                         | Usuário, sessões e foto apagados de vez                     | Integração | `API/users/users-profile.integration.spec.ts › deletes the user, their sessions and their photo for good`              | Passou    |
| CT-013 | RF005     | Tentar excluir a conta de outra pessoa    | Acesso negado                                               | Integração | `API/users/users-profile.integration.spec.ts › forbids deleting another user`                                          | Passou    |
| CT-014 | RF006     | Edição parcial do perfil                  | Só os campos enviados mudam                                 | Integração | `API/users/users-profile.integration.spec.ts › updates only the fields that were sent`                                 | Passou    |
| CT-015 | RF006     | Troca de senha                            | Exige a senha atual, mantém esta sessão e encerra as outras | Integração | `API/users/users-profile.integration.spec.ts › changes the password, keeps this session and signs out the others`      | Passou    |
| CT-016 | RF006     | Editar o perfil no app                    | Envia só o que mudou e atualiza a sessão                    | Tela       | `MOB/__tests__/edit-profile-screen.test.tsx › sends only what changed, updates the session and goes back with a toast` | Passou    |

### 10.6.2. Permissões do aparelho

| ID     | Requisito | Cenário                                          | Resultado esperado                               | Nível      | Teste automatizado                                                                                                                | Resultado |
| ------ | --------- | ------------------------------------------------ | ------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-017 | RF007     | Localização permitida no primeiro acesso         | O app avança para a permissão de notificações    | Tela       | `MOB/__tests__/permission-screens.test.tsx › advances to notifications as soon as location is granted`                            | Passou    |
| CT-018 | RF007     | Localização bloqueada nas configurações          | O app oferece abrir as configurações do aparelho | Tela       | `MOB/__tests__/permission-screens.test.tsx › offers the device settings when the permission is blocked`                           | Passou    |
| CT-019 | RF008     | Notificações permitidas                          | O aparelho é registrado na API e o app abre      | Tela       | `MOB/__tests__/permission-screens.test.tsx › enters the app after permission and device registration succeed`                     | Passou    |
| CT-020 | RF008     | Dois aparelhos na mesma conta                    | Os dois tokens ficam guardados, sem duplicar     | Integração | `API/users/user-devices.integration.spec.ts › keeps two devices for one user and refreshes an existing token without duplication` | Passou    |
| CT-021 | RF009     | Escolher foto da galeria sem permissão concedida | O app pede a permissão e segue se for aceita     | Componente | `MOB/components/ui/__tests__/avatar-picker.test.tsx › requests gallery permission when not yet granted and proceeds if accepted`  | Passou    |
| CT-022 | RF009     | Foto com dados de GPS                            | A API remove os metadados EXIF antes de guardar  | Unitário   | `API/users/avatar-processor.spec.ts › drops EXIF metadata such as the GPS location of the photo`                                  | Passou    |

### 10.6.3. Carteira de recebimento

| ID     | Requisito | Cenário                           | Resultado esperado                                                       | Nível      | Teste automatizado                                                                                                            | Resultado |
| ------ | --------- | --------------------------------- | ------------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-023 | RF010     | Motorista cria a carteira         | Subconta pedida ao Asaas com os dados do perfil e do formulário          | Integração | `API/wallets/wallets.integration.spec.ts › creates the wallet with the profile data plus the form data and starts the signup` | Passou    |
| CT-024 | RF010     | Duas criações ao mesmo tempo      | Uma única carteira                                                       | Integração | `API/wallets/wallets.integration.spec.ts › keeps a single wallet when two requests create it at the same time`                | Passou    |
| CT-025 | RF010     | Perfil sem CPF                    | Criação recusada até o CPF ser preenchido                                | Integração | `API/wallets/wallets.integration.spec.ts › refuses to create the wallet while the profile has no CPF`                         | Passou    |
| CT-026 | RF010     | Asaas recusa os dados             | Nada é gravado e a mensagem do Asaas aparece                             | Integração | `API/wallets/wallets.integration.spec.ts › does not store anything when Asaas rejects the data and shows its message`         | Passou    |
| CT-027 | RF010     | Acompanhar o cadastro no web      | A página consulta a cada 3 segundos e avisa quando a carteira fica ativa | Tela       | `WEB/pages/carteira/__tests__/nova.nuxt.test.ts › follows the signup every 3 seconds and announces the active wallet`         | Passou    |
| CT-028 | RF010     | Carteira no app sem CPF no perfil | O app pede o CPF antes do formulário                                     | Tela       | `MOB/__tests__/wallet-screen.test.tsx › asks the person to fill the CPF in the profile before creating the wallet`            | Passou    |

### 10.6.4. Anúncio de carona

| ID     | Requisito | Cenário                                       | Resultado esperado                                          | Nível      | Teste automatizado                                                                                                                                    | Resultado |
| ------ | --------- | --------------------------------------------- | ----------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-029 | RF011     | Publicar carona                               | Placa normalizada, preço fixo e pontos geográficos gravados | Integração | `API/rides/rides.integration.spec.ts › publishes a ride with normalized plate, fixed price and geographic points`                                     | Passou    |
| CT-030 | RF011     | Cliente envia um preço próprio                | O preço enviado é ignorado                                  | Integração | `API/rides/rides.integration.spec.ts › ignores a price sent by the client`                                                                            | Passou    |
| CT-031 | RF011     | Motorista sem carteira ativa                  | Publicação bloqueada com o motivo                           | Unitário   | `API/wallets/active-wallet.guard.spec.ts › blocks a driver without an active wallet with the reason`                                                  | Passou    |
| CT-032 | RF011     | Publicar pelo web                             | Envia horário local e placa normalizada, sem preço          | Componente | `WEB/components/rides/__tests__/RideOfferForm.nuxt.test.ts › publishes the ride with the local departure and the normalized plate, without any price` | Passou    |
| CT-033 | RF011     | Motorista sem carteira abre "Oferecer" no app | O app pede para criar a carteira primeiro                   | Tela       | `MOB/__tests__/offer-ride-screen.test.tsx › asks a driver without a wallet to create one before offering rides`                                       | Passou    |
| CT-034 | RF012     | Editar horário e vagas                        | Alterações gravadas, preço mantido                          | Integração | `API/rides/rides.integration.spec.ts › edits departure time and seats, keeping the price`                                                             | Passou    |
| CT-035 | RF012     | Reduzir vagas abaixo das já aprovadas         | Edição recusada                                             | Integração | `API/rides/rides.integration.spec.ts › refuses to reduce seats below the number already approved`                                                     | Passou    |
| CT-036 | RF013     | Cancelar uma carona                           | Carona cancelada uma vez; mudanças seguintes bloqueadas     | Integração | `API/rides/rides.integration.spec.ts › cancels a ride once and blocks further changes`                                                                | Passou    |
| CT-037 | RF013     | Cancelar carona com solicitações              | Solicitações pendentes e aprovadas canceladas junto         | Integração | `API/rides/rides.integration.spec.ts › cancels pending and approved requests together with the ride`                                                  | Passou    |

### 10.6.5. Busca e perfis

| ID     | Requisito | Cenário                               | Resultado esperado                                            | Nível      | Teste automatizado                                                                                                 | Resultado |
| ------ | --------- | ------------------------------------- | ------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ | --------- |
| CT-038 | RF014     | Buscar carona por origem e destino    | Caronas próximas dos dois pontos, destino mais perto primeiro | Integração | `API/rides/rides.integration.spec.ts › finds rides near both points, nearest destination first`                    | Passou    |
| CT-039 | RF014     | Origem ou destino a mais de 1 km      | Carona fora do resultado                                      | Integração | `API/rides/rides.integration.spec.ts › leaves out rides whose origin or destination is beyond 1 km`                | Passou    |
| CT-040 | RF014     | Carona que sai em menos de 30 minutos | Carona fora do resultado                                      | Integração | `API/rides/rides.integration.spec.ts › hides rides departing in less than 30 minutes`                              | Passou    |
| CT-041 | RF014     | Sugestões de endereço                 | Sugestões com coordenadas, com cache para buscas repetidas    | Integração | `API/places/places.integration.spec.ts › answers repeated searches from the cache, ignoring case and extra spaces` | Passou    |
| CT-042 | RF014     | Busca sem resultado no app            | O app explica e sugere ampliar a busca                        | Tela       | `MOB/__tests__/search-ride-screen.test.tsx › says when no ride matches and how to widen the search`                | Passou    |
| CT-043 | RF015     | Perfil do motorista na busca          | Dados públicos do motorista e preço na carona                 | Integração | `API/rides/rides.integration.spec.ts › returns the ride with its public driver data and price`                     | Passou    |
| CT-044 | RF015     | Abrir o perfil do motorista no app    | Nome, universidade, nota e caronas do motorista               | Tela       | `MOB/__tests__/driver-profile-screen.test.tsx › shows name, university, rating and rides of the driver`            | Passou    |
| CT-045 | RF017     | Abrir o perfil do passageiro no app   | Nome, universidade, nota e caronas do passageiro              | Tela       | `MOB/__tests__/passenger-profile-screen.test.tsx › shows name, university, rating and rides of the passenger`      | Passou    |

### 10.6.6. Solicitação de vaga

| ID     | Requisito     | Cenário                                 | Resultado esperado                                                          | Nível      | Teste automatizado                                                                                                                               | Resultado |
| ------ | ------------- | --------------------------------------- | --------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| CT-046 | RF016         | Passageiro pede vaga                    | Solicitação criada e listada                                                | Integração | `API/ride-requests/ride-requests.integration.spec.ts › lets a passenger request a published ride and list the request`                           | Passou    |
| CT-047 | RF016         | Dois passageiros disputam a última vaga | Só um pedido é aceito                                                       | Integração | `API/ride-requests/ride-requests.integration.spec.ts › accepts only one request when two passengers race for the last seat`                      | Passou    |
| CT-048 | RF016         | Pedir vaga na própria carona            | Pedido recusado                                                             | Integração | `API/ride-requests/ride-requests.integration.spec.ts › rejects requesting the own ride`                                                          | Passou    |
| CT-049 | RF016         | Enviar o pedido pelo app                | Pedido enviado e confirmação na tela                                        | Tela       | `MOB/__tests__/search-ride-request.test.tsx › sends the request and shows success`                                                               | Passou    |
| CT-050 | RF018         | Duas aprovações para a última vaga      | Só uma aprovação vale                                                       | Integração | `API/ride-requests/ride-requests.integration.spec.ts › approves only one request when two approvals race for the last seat`                      | Passou    |
| CT-051 | RF018 e RF019 | Motorista aprova e rejeita              | Só o dono da carona decide; pedidos de outros ficam ocultos                 | Integração | `API/ride-requests/ride-requests.integration.spec.ts › hides other drivers requests and blocks foreign approve or reject`                        | Passou    |
| CT-052 | RF018         | Aprovar pelo app                        | O pedido pendente passa para aprovado                                       | Tela       | `MOB/__tests__/incoming-requests-screen.test.tsx › approves a pending request`                                                                   | Passou    |
| CT-053 | RF020 e RF021 | Passageiro cancela o pedido             | Cancelamento permitido em pendente e aprovado enquanto a carona não começou | Integração | `API/ride-requests/ride-requests.integration.spec.ts › allows the passenger to cancel pending and approved requests while the ride is published` | Passou    |
| CT-054 | RF021         | Cancelar depois do início da corrida    | Cancelamento bloqueado                                                      | Integração | `API/ride-requests/ride-requests.integration.spec.ts › blocks cancel after the ride becomes in_progress`                                         | Passou    |
| CT-055 | RF020         | Cancelar pelo app                       | O pedido pendente é cancelado depois da confirmação                         | Tela       | `MOB/__tests__/my-requests-screen.test.tsx › cancels a pending request after confirmation`                                                       | Passou    |

### 10.6.7. Pagamento PIX e estorno

| ID     | Requisito     | Cenário                               | Resultado esperado                                              | Nível      | Teste automatizado                                                                                                                   | Resultado |
| ------ | ------------- | ------------------------------------- | --------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| CT-056 | RF022         | Aprovação de um pedido                | Cobrança PIX gerada com a divisão para o motorista              | Integração | `API/payments/payments.integration.spec.ts › generates a PIX charge split to the driver when the request is approved`                | Passou    |
| CT-057 | RF022         | Pagamento confirmado pelo Asaas       | Pagamento confirmado e motorista avisado                        | Integração | `API/payments/payments.integration.spec.ts › confirms the payment and notifies the driver when the webhook arrives`                  | Passou    |
| CT-058 | RF022         | Webhook com token errado              | Webhook recusado                                                | Integração | `API/payments/payments.integration.spec.ts › rejects webhooks with a wrong token`                                                    | Passou    |
| CT-059 | RF022         | Tela de pagamento com cobrança aberta | Valor, QR code e contagem regressiva                            | Tela       | `MOB/__tests__/payment-screen.test.tsx › shows the amount, the QR code and the countdown while the charge is open`                   | Passou    |
| CT-060 | RF023 e RF024 | Cobrança não paga em 15 minutos       | Cobrança expirada, vaga liberada e motorista avisado            | Integração | `API/payments/payments.integration.spec.ts › expires an unpaid charge, frees the seat and notifies the driver`                       | Passou    |
| CT-061 | RF023         | Cobrança ainda dentro do prazo        | Cobrança mantida                                                | Integração | `API/payments/payments.integration.spec.ts › does not expire a charge that is still within the 15 minutes`                           | Passou    |
| CT-062 | RF026         | Passageiro cancela depois de pagar    | Evento de estorno publicado na hora e estorno feito pelo worker | Integração | `API/payments/payments.integration.spec.ts › publishes the refund event right after the passenger cancels and the worker refunds it` | Passou    |
| CT-063 | RF026         | Falha no pedido de estorno            | Estorno tentado de novo depois, sem se perder                   | Integração | `API/payments/payments.integration.spec.ts › retries a failed refund later without losing it`                                        | Passou    |
| CT-064 | RF026         | Motorista cancela a carona            | Estorno de todos que pagaram e cobranças abertas anuladas       | Integração | `API/payments/payments.integration.spec.ts › refunds every paid passenger and voids unpaid charges when the driver cancels the ride` | Passou    |

### 10.6.8. Notificações

| ID     | Requisito     | Cenário                                   | Resultado esperado                                       | Nível      | Teste automatizado                                                                                                                              | Resultado |
| ------ | ------------- | ----------------------------------------- | -------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-065 | RF041         | Nova solicitação de vaga                  | Notificação entregue aos aparelhos do motorista          | Integração | `API/ride-requests/ride-requests.integration.spec.ts › delivers the request to registered driver devices and marks it processed`                | Passou    |
| CT-066 | RF027 e RF028 | Pedido aprovado ou rejeitado              | Notificação enviada a cada passageiro                    | Integração | `API/ride-requests/ride-requests.integration.spec.ts › sends approval and rejection to each passenger`                                          | Passou    |
| CT-067 | RF027         | Falha na entrega da notificação           | A solicitação continua valendo e a entrega fica pendente | Integração | `API/ride-requests/ride-requests.integration.spec.ts › keeps a failed delivery pending without undoing the request`                             | Passou    |
| CT-068 | RF029         | Carona aprovada a 10 minutos da saída     | Lembrete publicado exatamente 10 minutos antes           | Integração | `API/notifications/ride-reminders.integration.spec.ts › publishes at exactly ten minutes and lets only the registered worker send the push`     | Passou    |
| CT-069 | RF029         | Lembrete repetido ou entregue em paralelo | Um único lembrete enviado                                | Integração | `API/notifications/ride-reminders.integration.spec.ts › deduplicates repeated publications and concurrent deliveries using the persisted event` | Passou    |
| CT-070 | RF025         | Vaga liberada por falta de pagamento      | Motorista avisado                                        | Integração | `API/payments/payments.integration.spec.ts › expires an unpaid charge, frees the seat and notifies the driver`                                  | Passou    |
| CT-071 | RF041         | Tocar na notificação no app               | O app abre a tela de solicitações certa                  | Unitário   | `MOB/lib/__tests__/ride-request-notifications.test.ts › opens incoming requests for %s`                                                         | Passou    |

### 10.6.9. Execução da corrida e trajeto ao vivo

| ID     | Requisito     | Cenário                                  | Resultado esperado                                   | Nível      | Teste automatizado                                                                                               | Resultado |
| ------ | ------------- | ---------------------------------------- | ---------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------- | --------- |
| CT-072 | RF030 e RF031 | Iniciar e concluir a corrida             | Os dois momentos ficam registrados                   | Integração | `API/rides/rides.integration.spec.ts › starts and completes a ride, recording both moments`                      | Passou    |
| CT-073 | RF030         | Iniciar com pedidos ainda pendentes      | Pendentes rejeitados e aprovados avisados            | Integração | `API/rides/rides.integration.spec.ts › rejects pending requests and notifies approved passengers on start`       | Passou    |
| CT-074 | RF031         | Concluir sem ter iniciado                | Recusado                                             | Integração | `API/rides/rides.integration.spec.ts › refuses to start twice and to complete a ride that has not started`       | Passou    |
| CT-075 | RF032         | Motorista envia a posição                | Posição gravada e transmitida no canal da carona     | Integração | `API/tracking/tracking.integration.spec.ts › records the driver position and broadcasts it on the ride channel`  | Passou    |
| CT-076 | RF032         | 10 minutos antes da saída                | O compartilhamento começa antes do início da corrida | Integração | `API/tracking/tracking.integration.spec.ts › starts sharing 10 minutes before departure, before the ride starts` | Passou    |
| CT-077 | RF032         | Passageiro não aprovado tenta acompanhar | A carona fica oculta                                 | Integração | `API/tracking/tracking.integration.spec.ts › hides the ride from passengers who are not approved`                | Passou    |
| CT-078 | RF032         | Nova posição chega no app                | O mapa do passageiro se move na hora                 | Tela       | `MOB/__tests__/tracking-screen.test.tsx › moves the passenger map as soon as a new position arrives`             | Passou    |

### 10.6.10. Cancelamento por ausência do motorista

| ID     | Requisito     | Cenário                                         | Resultado esperado                                     | Nível      | Teste automatizado                                                                                                                          | Resultado |
| ------ | ------------- | ----------------------------------------------- | ------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-079 | RF039 e RF040 | Corrida não iniciada 15 minutos depois da saída | Carona cancelada, estorno feito e passageiros avisados | Integração | `API/rides/rides-no-show.integration.spec.ts › cancels a ride not started 15 minutes after departure, refunds and notifies every passenger` | Passou    |
| CT-080 | RF039         | Antes dos 15 minutos                            | A carona espera o prazo inteiro                        | Integração | `API/rides/rides-no-show.integration.spec.ts › waits the full 15 minutes after departure`                                                   | Passou    |
| CT-081 | RF039         | Evento repetido                                 | Uma única notificação e um único estorno               | Integração | `API/rides/rides-no-show.integration.spec.ts › keeps the notification and the refund to a single one when the event repeats`                | Passou    |
| CT-082 | RF039         | Motorista tenta agir depois do cancelamento     | Iniciar, editar e cancelar bloqueados                  | Integração | `API/rides/rides-no-show.integration.spec.ts › no longer lets the driver start, edit or cancel the ride`                                    | Passou    |

### 10.6.11. Avaliação

| ID     | Requisito     | Cenário                             | Resultado esperado                                                                 | Nível      | Teste automatizado                                                                                                        | Resultado |
| ------ | ------------- | ----------------------------------- | ---------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-083 | RF033         | Passageiro avalia depois da corrida | Avaliação do motorista gravada                                                     | Integração | `API/ratings/ratings.integration.spec.ts › lets the passenger rate the driver after the ride is completed`                | Passou    |
| CT-084 | RF034         | Motorista avalia cada passageiro    | Uma avaliação por passageiro aprovado                                              | Integração | `API/ratings/ratings.integration.spec.ts › lets the driver rate each approved passenger, without a comment`               | Passou    |
| CT-085 | RF033 e RF034 | Avaliar duas vezes a mesma pessoa   | Só uma avaliação por avaliador, avaliado e carona                                  | Integração | `API/ratings/ratings.integration.spec.ts › allows only one rating per rater, ratee and ride`                              | Passou    |
| CT-086 | RF033 e RF034 | Corrida ainda não concluída         | Avaliação recusada                                                                 | Integração | `API/ratings/ratings.integration.spec.ts › refuses to rate while the ride is %s`                                          | Passou    |
| CT-087 | RF033         | Nota fora de 1 a 5                  | Avaliação recusada                                                                 | Integração | `API/ratings/ratings.integration.spec.ts › rejects the invalid score %s`                                                  | Passou    |
| CT-088 | RF033 e RF034 | Avaliação repetida chega ao banco   | Vira conflito (409), sem erro interno                                              | Unitário   | `API/ratings/ratings.service.spec.ts › turns a repeated rating into a conflict`                                           | Passou    |
| CT-089 | RF034         | Motorista avalia pelo app           | Cada passageiro da corrida concluída recebe a nota                                 | Tela       | `MOB/__tests__/rate-ride-screen.test.tsx › lets the driver rate each passenger of a completed ride`                       | Passou    |
| CT-090 | RF033 e RF034 | Falha ao enviar a avaliação no app  | O formulário continua e a tela explica o motivo                                    | Tela       | `MOB/__tests__/rate-ride-screen.test.tsx › keeps the form and explains why a rating could not be sent`                    | Passou    |
| CT-091 | RF034         | Avaliações pendentes no web         | Só os passageiros aparecem para o motorista avaliar; o motorista é avaliado no app | Tela       | `WEB/pages/caronas/__tests__/index.nuxt.test.ts › asks only to rate the passengers, since the driver is rated in the app` | Passou    |

### 10.6.12. Histórico de caronas

| ID     | Requisito     | Cenário                                | Resultado esperado                                                          | Nível      | Teste automatizado                                                                                                              | Resultado |
| ------ | ------------- | -------------------------------------- | --------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-092 | RF035 e RF036 | Consultar o histórico                  | Caronas concluídas como motorista e como passageiro, mais recentes primeiro | Integração | `API/rides/rides-history.integration.spec.ts › lists completed rides as driver and as passenger, most recently completed first` | Passou    |
| CT-093 | RF036         | Ganhos do motorista                    | Soma só a parte paga dos passageiros aprovados                              | Integração | `API/rides/rides-history.integration.spec.ts › sums only the paid driver share of approved passengers as earnings`              | Passou    |
| CT-094 | RF035         | Passageiro vê uma carona compartilhada | Vê o motorista, sem os outros passageiros                                   | Integração | `API/rides/rides-history.integration.spec.ts › shows the driver to the passenger without exposing the other passengers`         | Passou    |
| CT-095 | RF035         | Histórico do passageiro no app         | Caronas agrupadas por mês                                                   | Tela       | `MOB/__tests__/ride-history-screen.test.tsx › lists the rides taken as passenger, grouped by month`                             | Passou    |
| CT-096 | RF035         | Comprovante do passageiro              | Valor pago separado em tarifa e taxa                                        | Componente | `MOB/components/__tests__/ride-history-receipt-dialog.test.tsx › shows what the passenger paid, split into fare and fee`        | Passou    |
| CT-097 | RF036         | Carona sem passageiros no comprovante  | Mostra que ninguém embarcou e nada foi recebido                             | Componente | `MOB/components/__tests__/ride-history-receipt-dialog.test.tsx › shows a driver ride nobody boarded with nothing received`      | Passou    |
| CT-098 | RF035 e RF036 | Histórico no web                       | Troca entre motorista e passageiro sem carregar de novo                     | Tela       | `WEB/pages/__tests__/historico.nuxt.test.ts › filters on the page when the role changes, without loading again`                 | Passou    |

### 10.6.13. Painel de métricas

| ID     | Requisito     | Cenário                                     | Resultado esperado                                               | Nível      | Teste automatizado                                                                                                            | Resultado |
| ------ | ------------- | ------------------------------------------- | ---------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- | --------- |
| CT-099 | RF037         | Rota concluída com vários passageiros       | Conta uma carona por trajeto, com ou sem passageiros             | Integração | `API/metrics/metrics.integration.spec.ts › counts a completed route once with several passengers and once without passengers` | Passou    |
| CT-100 | RF038         | Nota média recebida                         | Média das avaliações individuais, não das médias por carona      | Integração | `API/metrics/metrics.integration.spec.ts › averages individual received ratings rather than averaging route averages`         | Passou    |
| CT-101 | RF037 e RF038 | Antes da primeira carona                    | Contagens e valores zerados e médias nulas                       | Integração | `API/metrics/metrics.integration.spec.ts › returns zero counts and amounts with null averages before the first ride`          | Passou    |
| CT-102 | RF037 e RF038 | Métricas de outra conta                     | Contas isoladas; o identificador enviado pelo cliente é ignorado | Integração | `API/metrics/metrics.integration.spec.ts › isolates accounts and ignores client-supplied user identifiers`                    | Passou    |
| CT-103 | RF037 e RF038 | Painel no app                               | As duas visões (motorista e passageiro) vêm da mesma resposta    | Tela       | `MOB/__tests__/metrics-screen.test.tsx › shows both perspectives from the same response`                                      | Passou    |
| CT-104 | RF038         | Uma única avaliação recebida                | Texto no singular ("1 avaliação recebida")                       | Tela       | `MOB/__tests__/metrics-screen.test.tsx › counts a single rating in the singular`                                              | Passou    |
| CT-105 | RF037 e RF038 | Resposta antiga chega depois da nova no web | A tela mantém as métricas mais novas                             | Unitário   | `WEB/lib/__tests__/metrics-api.test.ts › keeps the newer metrics when an older request fails late`                            | Passou    |

### 10.6.14. Requisitos não funcionais

| ID     | Requisito | Cenário                                    | Resultado esperado                                          | Nível         | Teste automatizado                                                                                                                   | Resultado   |
| ------ | --------- | ------------------------------------------ | ----------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| CT-106 | RNF001    | Requisição por `http://` em produção       | Redirecionada para `https://`                               | Unitário      | `API/common/https-redirect.spec.ts › redirects in production when the request arrived over http`                                     | Passou      |
| CT-107 | RNF001    | A API inteira em produção                  | Redireciona para HTTPS e aplica os cabeçalhos de segurança  | Ponta a ponta | `Codigo/api/test/health.e2e-spec.ts › in production, redirects to https when the request arrives over http`                          | Passou      |
| CT-108 | RNF002    | Falhas passageiras do Asaas ao gerar o PIX | Até 3 tentativas, recuperando na terceira                   | Integração    | `API/payments/payments.integration.spec.ts › retries the charge up to 3 times and recovers from transient failures`                  | Passou      |
| CT-109 | RNF002    | Tempo limite de cada tentativa             | No máximo 3 segundos por etapa da cobrança                  | Unitário      | `API/wallets/asaas/http-asaas-gateway.spec.ts › waits at most 3 seconds for each step of the charge and 20 for the other calls`      | Passou      |
| CT-110 | RNF002    | As 3 tentativas falham                     | A aprovação volta para pendente                             | Integração    | `API/payments/payments.integration.spec.ts › reverts the approval to pending when the charge fails 3 times`                          | Passou      |
| CT-111 | RNF003    | Busca com 20 usuários simultâneos          | Tempo médio abaixo de 3 segundos                            | Carga         | `Codigo/api/test/load/rides-search.load-spec.ts › runs k6 with ${CONCURRENT_USERS} simultaneous users and stays under the limit`     | Ver seção 9 |
| CT-112 | RNF004    | Senha gravada no cadastro                  | Só o hash bcrypt, nunca a senha                             | Unitário      | `API/users/password-hasher.spec.ts › stores a bcrypt hash with the configured cost, never the password`                              | Passou      |
| CT-113 | RNF005    | Transmissão da posição demora              | Desiste em 5 segundos para não segurar o envio do motorista | Unitário      | `API/tracking/location-broadcaster.spec.ts › gives up after 5 seconds, so a slow Supabase does not hold the driver request`          | Passou      |
| CT-114 | RNF006    | Cancelamento de uma solicitação paga       | Evento de estorno publicado na hora, para o worker estornar | Integração    | `API/payments/payments.integration.spec.ts › publishes the refund event right after the passenger cancels and the worker refunds it` | Passou      |

Os requisitos não funcionais também foram medidos fora dos testes automatizados, com a API publicada, na avaliação da arquitetura (seção 9): RNF001 com `curl`, `openssl` e SSL Labs, RNF003 com o k6, RNF005 com o script `measure-live-location.mjs` e no celular, e RNF006 no painel do Asaas e nos logs do Render.

## 10.7. Execução e resultados

Execução de referência em 09/12/2026, na `master`, com `npm run test:cov` em cada projeto:

| Projeto | Arquivos de teste | Testes                     | Linhas | Ramos | Funções |
| ------- | ----------------- | -------------------------- | ------ | ----- | ------- |
| API     | 44                | 679 aprovados, 2 ignorados | 94,9%  | 85,0% | 93,4%   |
| Web     | 59                | 624 aprovados              | 96,2%  | 91,9% | 94,4%   |
| Mobile  | 92                | 942 aprovados              | 92,1%  | 88,3% | 86,2%   |

A cobertura do web conta as bibliotecas, o servidor e também as páginas e os componentes `.vue`. Todos os 114 casos da seção 10.6 passaram nessa execução. Os 2 testes ignorados da API são os de mensageria com um RabbitMQ de verdade, que só rodam com `AMQP_TEST_URL` definida (seção 10.4). O teste de carga (CT-111) não roda no `npm test`: ele exige o k6 e a API no ar, e o resultado medido está na seção 9.2 (tempo médio de 296 ms, contra o limite de 3 segundos).

A evolução da cobertura ao longo do projeto, com as lacunas encontradas e o commit que fechou cada uma, está em `Codigo/docs/testes.md`: a revisão das funcionalidades prioritárias e a das desejáveis.

## 10.8. Lacunas conhecidas

- **Serviços reais:** as conexões com o Postgres de produção, o Firebase e o Supabase Storage e o início do servidor (`main.ts`) não têm teste automatizado, porque nos testes esses serviços são substituídos por versões falsas. Eles são conferidos no teste manual no celular e com a API publicada.
- **Comportamento nativo do Android:** a câmera, o GPS real, a entrega das notificações push pelo Firebase e o trabalho em segundo plano do app. Os testes do mobile substituem esses módulos por mocks, e o comportamento real é conferido no celular (seção 8).
- **Proteções inalcançáveis:** alguns ramos de segurança que o banco ou a rota protegida tornam impossíveis de alcançar pela API ou pela tela, listados com o motivo na seção "Fora da cobertura, de propósito" de `Codigo/docs/testes.md`.

## 10.9. Riscos

- **Instabilidade com a máquina carregada:** alguns testes de integração da API que usam o Supertest e os primeiros testes de cada arquivo `*.nuxt.test.ts` do web já falharam por tempo limite com várias suítes rodando ao mesmo tempo. Sozinhos, sempre passam. Os casos estão em "Instabilidades conhecidas" de `Codigo/docs/testes.md`.
- **Diferença entre o sandbox e a produção do Asaas:** os testes simulam o Asaas, e o teste real usa o sandbox. A passagem para a produção do Asaas (seção 7 do relatório de encerramento) exige repetir o teste de pagamento e estorno.
- **Partida a frio do Render:** a primeira requisição depois de um período sem uso pode passar de 30 segundos (seção 9.2). Os testes automatizados não pegam esse atraso, que é tratado no app com um tempo limite maior na aprovação.

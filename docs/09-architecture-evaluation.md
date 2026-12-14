<a name="architecture-evaluation"></a>

# 9. Avaliação da Arquitetura

## 9.1. Cenários

Os cenários cobrem os seis requisitos não funcionais da seção 4 (RNF001 a RNF006). Os cenários 5 e 6 (RNF002 e RNF006) já foram medidos em teste real e estão na [seção 9.3](#pix-evidence).

O relatório ATAM completo (direcionadores, árvore de utilidade, riscos, não-riscos, trade-offs, pontos de sensibilidade e plano de ação) está em [`atam/atam-report.md`](atam/atam-report.md).

**Cenário 1 - Segurança no transporte (RNF001):** um cliente (aplicativo, site ou ferramenta como `curl`) chama a API publicada usando `http://`. A requisição deve ser redirecionada para `https://` antes de chegar a qualquer rota, e a conexão segura deve usar TLS com certificado válido.

**Cenário 2 - Desempenho da busca (RNF003):** 20 usuários autenticados chamam ao mesmo tempo `GET /api/rides/search` com origem e destino próximos de caronas publicadas. O tempo médio de resposta deve ficar abaixo de 3 segundos por requisição.

**Cenário 3 - Proteção das senhas (RNF004):** uma pessoa se cadastra pela rota `POST /api/users`. A senha nunca pode ser gravada em texto puro: o banco deve guardar apenas o hash bcrypt, e o login deve validar a senha contra esse hash.

**Cenário 4 - Localização em tempo real (RNF005):** durante uma corrida em andamento, o aplicativo do motorista envia a posição do celular, inclusive com o app minimizado, e o passageiro acompanha o carro no mapa. A posição exibida ao passageiro deve ser atualizada em no máximo 10 segundos.

## 9.2. Avaliação

> **Versão inicial (02/12/2026).** Os seis requisitos (RNF001 a RNF006) têm cenário, medição e resultado. RNF003 foi medido com a API rodando na máquina local, ligada ao banco do Supabase do projeto. RNF005 foi medido assim e também de ponta a ponta, com os aplicativos num emulador e num celular e a API no Render (ver cada seção).

Cada requisito segue o formato de cenário de atributo de qualidade do ATAM (atributo, ambiente, estímulo, mecanismo e medida de resposta), com o valor esperado da seção 4 comparado ao valor medido. Ao final ficam os riscos, pontos de sensibilidade e trade-offs observados.

**Ferramentas utilizadas:**

| Requisito       | Ferramenta                                                                                      | O que mediu                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| RNF001          | `curl`, `openssl s_client` e [Qualys SSL Labs](https://www.ssllabs.com/ssltest/)                | Redirecionamento para HTTPS, versão do TLS, certificado e nota da configuração |
| RNF001 e RNF004 | Vitest (testes unitários, de integração e e2e da API)                                           | Regra de redirecionamento, hash bcrypt gravado no banco                        |
| RNF002          | Vitest (testes de integração do pagamento)                                                      | Até 3 tentativas de 3 segundos na geração do QR code                           |
| RNF003          | [k6](https://k6.io) v2.4.0, da Grafana Labs                                                     | Tempo de resposta da busca com 20 usuários simultâneos                         |
| RNF005          | Script `measure-live-location.mjs` (cliente do Supabase Realtime) e Jest (testes do aplicativo) | Tempo entre atualizações da posição vistas pelo passageiro                     |
| RNF006          | Painel do Asaas, banco de dados e logs do Render                                                | Tempo entre o cancelamento e o disparo do estorno                              |

### RNF001 - Comunicação via HTTPS/TLS

| **Atributo de Qualidade:** | Segurança                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Requisito de Qualidade** | Toda comunicação entre cliente e servidor deve ocorrer via HTTPS/TLS                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Preocupação:**           | Dados de login, tokens e dados pessoais dos estudantes não podem trafegar em texto aberto, onde poderiam ser lidos ou alterados no caminho                                                                                                                                                                                                                                                                                                                                                                               |
| **Cenário(s):**            | Cenário 1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Ambiente:**              | API publicada no Render (`unicarona-api.onrender.com`), atrás do proxy TLS da plataforma                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Estímulo:**              | Requisição `http://` para uma rota da API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Mecanismo:**             | O Render encerra o TLS e repassa a requisição com o cabeçalho `x-forwarded-proto`. Em produção, a API confia no primeiro proxy (`trust proxy`) e o middleware `httpsRedirect` (`Codigo/api/src/common/https-redirect.ts`) devolve 308 para qualquer requisição que não chegou por HTTPS, exceto `/api/health`, usado pela verificação de saúde da hospedagem. O `helmet` envia o HSTS e a diretiva `upgrade-insecure-requests`. O aplicativo e o site só apontam para a URL `https://` (`eas.json` e variável da Vercel) |
| **Medida de Resposta:**    | Nenhuma requisição atendida sem TLS; conexão com TLS 1.2 ou superior e certificado válido                                                                                                                                                                                                                                                                                                                                                                                                                                |

**Resultado medido em 02/12/2026**:

- `http://unicarona-api.onrender.com/api/rides/search` respondeu **301** para a mesma rota em `https://`. O redirecionamento acontece já na borda do Render, antes da API.
- A conexão segura negociou **TLS 1.3** com a cifra `TLS_AES_256_GCM_SHA384`. O certificado (`CN=onrender.com`, emitido pela Google Trust Services) vale até 17/02/2027.
- Em 03/12/2026, o teste do [Qualys SSL Labs](https://www.ssllabs.com/ssltest/) deu nota **A** e **A+** aos dois servidores que atendem o domínio no Render. Os dois servidores são da infraestrutura do Render, fora do controle do projeto, e ambos ficaram nas notas mais altas da escala.
- Testes automatizados da regra de redirecionamento (`https-redirect.spec.ts`, 6 testes) e os 6 testes e2e de saúde e HTTPS, entre eles "in production, redirects to https when the request arrives over http", passaram.
- O requisito RNF001 foi **cumprido**.

![Print da página de resultado do Qualys SSL Labs para unicarona-api.onrender.com, em 03/12/2026](images/architecture-evaluation/rnf001-ssllabs.jpg)

**Considerações sobre a arquitetura:**

- **Riscos:** não identificado. O TLS é encerrado pelo Render; do proxy ao contêiner o tráfego fica na rede interna da plataforma, fora do controle do projeto.
- **Pontos de sensibilidade:** a exceção do redirecionamento para `/api/health`. Ampliar essa exceção a outras rotas permitiria tráfego em HTTP.
- **Tradeoff:** não identificado.

### RNF004 - Senhas com hash bcrypt

| **Atributo de Qualidade:** | Segurança                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Requisito de Qualidade** | As senhas dos usuários devem ser armazenadas com hash bcrypt                                                                                                                                                                                                                                                |
| **Preocupação:**           | Se o banco vazar, as senhas dos estudantes não podem ser recuperadas nem reaproveitadas em outros serviços                                                                                                                                                                                                  |
| **Cenário(s):**            | Cenário 3                                                                                                                                                                                                                                                                                                   |
| **Ambiente:**              | API em teste automatizado, com o mesmo código publicado                                                                                                                                                                                                                                                     |
| **Estímulo:**              | Cadastro de usuário e login                                                                                                                                                                                                                                                                                 |
| **Mecanismo:**             | O `PasswordHasher` (`Codigo/api/src/users/password-hasher.ts`) gera o hash com `bcrypt.hash` e custo 12 e valida com `bcrypt.compare`. A coluna guarda só o hash (`password_hash`). No login de e-mail inexistente, o bcrypt roda contra um hash falso, para o tempo de resposta não revelar quem tem conta |
| **Medida de Resposta:**    | Hash no formato `$2b$12$...`, salt aleatório e senha original nunca gravada                                                                                                                                                                                                                                 |

**Resultado**:

- Os 3 testes do `password-hasher.spec.ts` passaram: o hash segue o formato `$2b$12$` com 53 caracteres e não contém a senha; a mesma senha gera hashes diferentes (salt aleatório); a senha certa é aceita e a errada recusada.
- O teste de integração do cadastro (`users.integration.spec.ts`, "registers a user with a profile photo") passou: ele confere que a linha gravada no banco começa com `$2b$12$` e que a resposta da API não traz a senha.
- O requisito RNF004 foi **cumprido**.

**Considerações sobre a arquitetura:**

- **Riscos:** não identificado.
- **Pontos de sensibilidade:** o custo do bcrypt (`BCRYPT_COST = 12`). Cada ponto a mais dobra o tempo do hash.
- **Tradeoff:** segurança contra força bruta contra tempo de cadastro e login (cerca de 250 ms por hash com custo 12).

### RNF005 - Localização em tempo real em até 10 segundos

| **Atributo de Qualidade:** | Desempenho                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Requisito de Qualidade** | A localização em tempo real deve ser atualizada em no máximo 10 segundos                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Preocupação:**           | O passageiro precisa ver o motorista chegando com atraso pequeno, para saber a hora de ir ao ponto de embarque                                                                                                                                                                                                                                                                                                                                                              |
| **Cenário(s):**            | Cenário 4                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Ambiente:**              | API rodando na máquina local, ligada ao banco e ao canal Realtime do Supabase do projeto. Uma carona de teste em andamento, com um motorista e um passageiro aprovado                                                                                                                                                                                                                                                                                                       |
| **Estímulo:**              | O motorista envia a posição a cada 5 segundos, como o aplicativo faz, durante 2 minutos, enquanto o passageiro acompanha a corrida inscrito no canal Realtime                                                                                                                                                                                                                                                                                                               |
| **Mecanismo:**             | O aplicativo do motorista lê o GPS a cada 5 segundos (`SEND_INTERVAL_MS = 5_000`, `timeInterval` do `expo-location`) e envia a posição à API, inclusive com o app minimizado, por um serviço Android em segundo plano (`background-location.ts`). A API grava a posição e a publica no canal Realtime da corrida (`location-broadcaster.ts`). O passageiro recebe a posição por esse canal sem precisar recarregar; sem o Realtime, a tela consulta a API a cada 5 segundos |
| **Medida de Resposta:**    | Intervalo entre duas atualizações vistas pelo passageiro menor ou igual a 10 segundos                                                                                                                                                                                                                                                                                                                                                                                       |

**Ferramenta:** script de medição `Codigo/api/scripts/measure-live-location.mjs`. Ele faz o papel do motorista, chamando `POST /api/rides/:id/locations` a cada 5 segundos, e o do passageiro, usando o mesmo cliente `@supabase/supabase-js` do aplicativo para se inscrever no canal devolvido por `GET /api/rides/:id/tracking`. Para cada posição, registra o horário do envio e o horário em que ela chega ao passageiro.

**Resultado medido em 02/12/2026**:

| Medida                                                   | Esperado      | Medido                                           |
| -------------------------------------------------------- | ------------- | ------------------------------------------------ |
| Intervalo entre duas atualizações vistas pelo passageiro | até 10.000 ms | média de **4.992 ms**, máximo de **5.195 ms**    |
| Tempo do envio do motorista até a chegada ao passageiro  |               | média de 508 ms, p95 de 705 ms, máximo de 863 ms |
| Tempo de resposta da API ao envio                        |               | média de 428 ms, máximo de 781 ms                |
| Posições perdidas                                        | 0             | **0** de 24                                      |

- O passageiro recebeu todas as 24 posições, com no máximo 5,2 segundos entre uma e outra, cerca de metade do limite. O requisito RNF005 foi **cumprido** no ambiente medido.
- O intervalo é dominado pelo envio a cada 5 segundos. A entrega em si (API, banco e Realtime) leva menos de 1 segundo.
- O envio no aparelho também está coberto por testes: os 20 testes do envio em segundo plano passaram, entre eles "waits 5 seconds between two sends, as the app does with the screen open" e "sends the positions the system delivers with the app minimized".
- Como reproduzir: com a API rodando (`npm run start:dev`), `npm run measure:fixtures -- create <arquivo.json>` cria as contas e a carona de teste e faz o login delas; em seguida, `npm run measure:location` com `DRIVER_TOKEN`, `PASSENGER_TOKEN`, `RIDE_ID` e `API_URL` definidos. `npm run measure:fixtures -- clean` apaga tudo o que foi criado.

**Medição ponta a ponta em 03/12/2026**: para cobrir o trecho que a medição anterior deixou de fora, a corrida rodou com os aplicativos de verdade e a API publicada no Render. O motorista usou o aplicativo 0.6.0 num emulador Android, com o GPS do emulador percorrendo o trajeto da carona a cada segundo (`adb emu geo fix`); o passageiro acompanhou a corrida no aplicativo 0.6.0 num celular Android. Ao mesmo tempo, o script de medição, sem `DRIVER_TOKEN`, entrou no canal Realtime com o token do passageiro e só registrou a chegada de cada posição, por 2 minutos.

| Medida                                                   | Esperado      | Medido                                                         |
| -------------------------------------------------------- | ------------- | -------------------------------------------------------------- |
| Intervalo entre duas atualizações vistas pelo passageiro | até 10.000 ms | média de **5.177 ms**, p95 de 5.794 ms, máximo de **5.839 ms** |
| Posições recebidas em 2 minutos                          |               | **24**                                                         |

- Com leitura do GPS no aparelho, envio pela rede até o Render, gravação no banco e entrega pelo Realtime, a posição chegou ao passageiro no máximo 5,8 segundos depois da anterior. O requisito RNF005 foi **cumprido** de ponta a ponta.
- O tempo entre a gravação no banco e a chegada ao passageiro não entra na tabela: ele compara o relógio do servidor com o do computador da medição, que diferem em cerca de 1 segundo.
- **Limitação:** o GPS do motorista foi simulado pelo emulador, e o celular do motorista não foi usado. A leitura de GPS de um aparelho real, sobretudo parado ou em ambiente fechado, pode chegar em intervalos irregulares.

![Tela de acompanhamento ao vivo no celular do passageiro durante a medição, com o carro a 34% do trajeto](images/architecture-evaluation/rnf005-phone-passenger.png)

Gráfico montado a partir dos dados da medição de 02/12/2026 (o script de medição não gera imagem):

![Intervalo entre atualizações e tempo de entrega de cada uma das 24 posições, com a linha do limite de 10 segundos](images/architecture-evaluation/rnf005-chart.png)

**Considerações sobre a arquitetura:**

- **Riscos:** o broadcast do Realtime não guarda mensagens; o passageiro que perde a conexão perde as posições do período e só recupera a última pela rota de acompanhamento. O Realtime depende do Supabase, que ficou fora do ar em 02/12/2026.
- **Pontos de sensibilidade:** o intervalo de envio do aplicativo (`SEND_INTERVAL_MS = 5_000`). O intervalo medido é esse valor mais a variação do aparelho e da rede; perto de 10 segundos, o requisito deixa de ser cumprido.
- **Tradeoff:** latência contra garantia de entrega: o broadcast entrega rápido e sem histórico, em vez de uma fila com garantia de entrega e mais atraso.

### RNF003 - Tempo de resposta da busca com 20 usuários

| **Atributo de Qualidade:** | Desempenho                                                                                                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Requisito de Qualidade** | Tempo de resposta médio inferior a 3 segundos com pelo menos 20 usuários simultâneos                                                                                                                                        |
| **Preocupação:**           | A busca deve continuar rápida nos horários de pico das aulas, quando muitos estudantes procuram carona ao mesmo tempo                                                                                                       |
| **Cenário(s):**            | Cenário 2                                                                                                                                                                                                                   |
| **Ambiente:**              | API rodando na máquina local, ligada ao banco Postgres do Supabase do projeto, com 200 caronas de teste no trajeto buscado. Uma segunda rodada usou o banco PGlite em memória, com 2.000 caronas, para o teste automatizado |
| **Estímulo:**              | 20 usuários autenticados, cada um com o próprio token, chamando `GET /api/rides/search` sem pausa, ao mesmo tempo, por 60 segundos                                                                                          |
| **Mecanismo:**             | A busca é uma única consulta geoespacial no PostGIS (`ST_DWithin` em torno da origem e do destino), com índices GiST nas duas colunas de localização e limite de 50 resultados                                              |
| **Medida de Resposta:**    | Tempo médio de resposta abaixo de 3 segundos e nenhuma resposta de erro                                                                                                                                                     |

**Ferramenta:** [k6](https://k6.io) v2.4.0 (Grafana Labs, gratuito e de código aberto), cenário `constant-vus` com 20 usuários virtuais por 60 segundos. O k6 reprova a execução se algum limite for ultrapassado: tempo médio (`http_req_duration avg<3000`), taxa de erro (`http_req_failed rate==0`) e verificações de cada resposta (status `200` e lista de caronas não vazia).

**Resultado medido em 02/12/2026 com o banco do Supabase**:

| Medida                  | Esperado           | Medido                          |
| ----------------------- | ------------------ | ------------------------------- |
| Tempo médio de resposta | menor que 3.000 ms | **296 ms**                      |
| Mediana                 |                    | 292 ms                          |
| Percentil 90            |                    | 322 ms                          |
| Percentil 95            |                    | 338 ms                          |
| Percentil 99            |                    | 392 ms                          |
| Máximo                  |                    | 739 ms                          |
| Requisições com erro    | 0                  | **0** de 4.031 (67 por segundo) |
| Verificações aprovadas  | 100%               | 8.062 de 8.062                  |

- O tempo médio ficou em **10% do limite** de 3 segundos e nem a pior requisição chegou a 0,8 segundo. Os três limites do k6 foram respeitados e o requisito RNF003 foi **cumprido**.
- Cada requisição já inclui a ida e volta da API até o banco do Supabase pela internet. Fica de fora só o trecho entre o celular e o Render.

Saída do k6 no terminal ao fim da execução, com os três limites aprovados:

![Saída do k6 com os limites aprovados e as métricas de tempo de resposta](images/architecture-evaluation/rnf003-k6-supabase-terminal.png)

Métricas principais do resumo do k6:

| Métrica do k6                                                          | O que significa                                                                    | Valor                                                                  |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `http_req_duration`                                                    | Tempo total de cada requisição, do envio ao fim da resposta. É a métrica do RNF003 | média 296 ms, mediana 291 ms, p95 337 ms, máximo 738 ms                |
| `http_req_waiting`                                                     | Tempo esperando a API processar e começar a responder (busca no banco incluída)    | média 296 ms, praticamente todo o tempo da requisição                  |
| `http_req_sending` e `http_req_receiving`                              | Tempo para enviar o pedido e baixar a resposta                                     | menos de 1 ms em média                                                 |
| `http_req_blocked`, `http_req_connecting` e `http_req_tls_handshaking` | Espera por conexão livre, abertura da conexão e negociação TLS                     | perto de 0, porque a conexão é reaproveitada e o teste local é sem TLS |
| `iteration_duration`                                                   | Tempo de uma rodada completa de cada usuário virtual (uma busca e as verificações) | média 298 ms                                                           |
| `http_reqs` e `iterations`                                             | Quantidade de requisições feitas                                                   | 4.031, cerca de 67 por segundo                                         |
| `data_received` e `data_sent`                                          | Volume de dados baixados e enviados                                                | 156 MB recebidos, 2,16 MB enviados                                     |
| `checks`                                                               | Porcentagem das verificações aprovadas (status 200 e lista de caronas não vazia)   | 100%                                                                   |
| `http_req_failed`                                                      | Porcentagem de requisições com erro                                                | 0%                                                                     |
| `vus` e `vus_max`                                                      | Usuários virtuais simultâneos                                                      | 20                                                                     |

Nas colunas, `avg` é a média, `med` a mediana, `min` e `max` o menor e o maior valor, e `p90`, `p95` e `p99` o tempo abaixo do qual ficaram 90%, 95% e 99% das requisições.

Relatório gerado pelo próprio k6, com os títulos traduzidos para português. Gráficos ao longo dos 60 segundos (taxa de requisições, usuários virtuais e tempo de resposta médio, p90, p95 e p99):

![Gráficos do relatório do k6 durante o teste de carga](images/architecture-evaluation/rnf003-k6-charts-pt.png)

Resumo do mesmo relatório, com os valores agregados de toda a execução:

![Resumo do relatório do k6 com as tabelas de tempos, contadores, taxas e medidores](images/architecture-evaluation/rnf003-k6-summary-pt.png)

**Rodada com o banco em memória**: média de 419 ms, p95 de 711 ms, máximo de 1.022 ms e nenhum erro em 2.858 requisições. Os tempos são maiores porque o PGlite atende uma consulta por vez e divide o processador com o k6.

- Como reproduzir: instalar o k6 (`winget install GrafanaLabs.k6`). Para o banco em memória, rodar `npm run test:load` na pasta `Codigo/api`: o teste (`test/load/rides-search.load-spec.ts`) sobe a API, cadastra caronas e usuários, faz os logins e executa o script do k6 (`test/load/rides-search.k6.js`). `LOAD_DURATION_MS` troca a duração, `LOAD_REPORT_PATH` grava o resumo em JSON e `LOAD_HTML_REPORT_PATH` grava o relatório HTML. Para o banco do Supabase, criar os dados com `npm run measure:fixtures -- create <arquivo.json>` e rodar o mesmo script do k6 com `BASE_URL`, `TOKENS` e `SEARCH_QUERY`.

**Considerações sobre a arquitetura:**

- **Riscos:** o banco do Supabase é ponto único de falha (fora do ar por cerca de duas horas em 02/12/2026). A partida a frio do Render pode passar de 30 segundos na primeira requisição.
- **Pontos de sensibilidade:** o raio da busca (`ST_DWithin`) e o limite de resultados (`MAX_SEARCH_RESULTS = 50`). Aumentar um ou remover o outro faz cada busca ler e devolver muito mais linhas.
- **Tradeoff:** simplicidade do monolito modular, que cabe no plano gratuito, contra escalar a busca separada das outras funcionalidades.

### Riscos e limitações observados

- **Risco - disponibilidade do banco:** em 02/12/2026 o banco do Supabase ficou cerca de duas horas fora do ar, das 11h às 13h, respondendo `tenant/user ... not found`, com o projeto em "Coming up" no painel. Nesse período a API publicada não atendeu o `/api/health` e os logs do Supabase mostraram migrações internas do Storage falhando até a restauração terminar, às 13:02. O banco é ponto único de falha: sem ele, nenhuma funcionalidade da API funciona. O plano gratuito não oferece réplica nem garantia de retomada.
- **Ponto de sensibilidade - partida a frio:** o plano gratuito do Render desliga a API sem uso. A primeira requisição depois disso pode passar de 30 segundos, o que afeta a percepção de desempenho, mas não o tempo das requisições seguintes medido no RNF003.
- **Trade-off - custo do bcrypt:** o custo 12 deixa o cadastro e o login mais lentos (cerca de 250 ms por hash, medido nos testes) em troca de dificultar ataques de força bruta caso o banco vaze.
- **Limitação - TLS fora da API:** o TLS é encerrado pelo Render. Entre o proxy e o contêiner a comunicação fica na rede interna da plataforma, fora do controle do projeto.

<a name="pix-evidence"></a>

## 9.3. Evidência: pagamento PIX e estorno (RNF002 e RNF006)

Esta seção registra o teste ponta a ponta do pagamento PIX e do estorno automático feito em 02/11/2026, com o back-end publicado no Render, o aplicativo em um celular Android e o sandbox do Asaas.

### Cenários

**Cenário 5 - Confiabilidade da geração do QR code (RNF002):** ao aprovar uma solicitação, a API gera a cobrança PIX no Asaas. Cada chamada ao gateway tem limite de 3 segundos e é repetida em até 3 tentativas. Se nenhuma tentativa der certo, a aprovação volta para pendente, para nunca segurar uma vaga sem meio de pagar.

**Cenário 6 - Desempenho do estorno (RNF006):** quando a solicitação paga é cancelada (pela passageira ou pelo cancelamento da carona), a chamada de estorno ao Asaas deve ser disparada em até 2 minutos, de forma assíncrona, pela fila `payments` do RabbitMQ.

### Avaliação

| **Atributo de Qualidade:** | Confiabilidade e desempenho                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Requisito de Qualidade** | RNF002: até 3 tentativas com limite de 3 segundos cada. RNF006: chamada de estorno disparada em até 2 minutos após o cancelamento                                                                                                                                                                                                                                                                                  |
| **Preocupação:**           | O dinheiro do passageiro não pode se perder: a cobrança precisa resistir a falhas do gateway e o estorno precisa sair sozinho e rápido                                                                                                                                                                                                                                                                             |
| **Cenário(s):**            | Cenários 5 e 6                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Ambiente:**              | API no Render, banco no Supabase, fila no CloudAMQP, Asaas em sandbox, aplicativo Android de desenvolvimento                                                                                                                                                                                                                                                                                                       |
| **Estímulo (RNF006):**     | A passageira, depois de pagar o PIX, cancela a solicitação no aplicativo                                                                                                                                                                                                                                                                                                                                           |
| **Mecanismo:**             | O cancelamento marca o pagamento como `refund_pending` e publica o evento `payments.refund`. O consumidor do worker de eventos chama o estorno no Asaas. Um mecanismo de segurança do Asaas valida cada estorno por webhook (`POST /api/payments/webhooks/asaas/authorizations`), que a API aprova quando o valor corresponde a um estorno pedido pela plataforma. O agendador republica o evento se ele se perder |
| **Medida de Resposta:**    | RNF006: chamada de estorno em até 2 minutos. RNF002: até 3 tentativas de no máximo 3 segundos                                                                                                                                                                                                                                                                                                                      |

**Considerações sobre a arquitetura:**

- **Riscos:** o estorno depende de saldo na conta da plataforma no Asaas, porque o split repassa o valor ao motorista na hora.
- **Pontos de sensibilidade:** o limite de tempo e o número de tentativas da cobrança (`CHARGE_REQUEST_TIMEOUT_MS` e `CHARGE_MAX_ATTEMPTS`) e a autorização do estorno pelo webhook do Asaas.
- **Tradeoff:** confiabilidade da cobrança contra tempo de aprovação (até cerca de 9 segundos no pior caso) e consistência do estorno, marcado como concluído só quando o Asaas termina, contra retorno rápido ao usuário.

### Resultado medido do RNF006

Solicitação `cd53c302-3b62-4e44-9069-bf27e2b8c5f5`, cobrança `pay_trw9qq08ezv9lpta`, valor de R$ 6,00. Horários de Brasília (UTC-3).

| Etapa                                         | Horário           | Fonte                                                                                           |
| --------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------- |
| Aprovação do motorista e geração do QR code   | 14:37:56          | Banco (`responded_at`) e Asaas                                                                  |
| Pagamento do PIX por outra conta do sandbox   | 14:41:14          | Comprovante Pix do Asaas                                                                        |
| Cancelamento da solicitação pela passageira   | 14:41:39          | Banco (`refund_requested_at`)                                                                   |
| Estorno criado no Asaas (chamada disparada)   | 14:41:41          | Asaas (`dateCreated` do estorno)                                                                |
| Autorização do estorno pelo webhook do Render | cerca de 14:41:45 | Logs das autorizações do Asaas e log do Render (`Critical action PIX_REFUND value=6: APPROVED`) |
| Devolução concluída pelo Asaas (`DONE`)       | 14:42:26          | Asaas (`effectiveDate`) e comprovante Pix                                                       |
| Cobrança marcada como `refunded`              | 14:42:29          | Banco (`refunded_at`)                                                                           |

- **Disparo do estorno:** cerca de **2 segundos** após o cancelamento, contra o limite de 2 minutos (1,7% do limite). O requisito RNF006 foi **cumprido**.
- **Devolução completa:** 47 segundos após o cancelamento, sem nenhuma ação manual no painel do Asaas. O comprovante Pix mostra a devolução de R$ 6,00 da conta da plataforma para a conta pagadora às 14:42:26.
- O prazo do RNF006 vale para a chamada ao gateway; a liquidação final na conta do passageiro continua dependendo do prazo do Asaas e do banco (restrição arquitetural da seção 4.3).

### Evidência do RNF002

- A chamada de geração do QR code (`createCustomer`, `createPixPayment` e `getPixQrCode`) usa limite de 3000 ms por tentativa (`CHARGE_REQUEST_TIMEOUT_MS`) e é repetida em até 3 tentativas (`CHARGE_MAX_ATTEMPTS`).
- Testes automatizados de integração em `Codigo/api/src/payments/payments.integration.spec.ts`: "retries the charge up to 3 times and recovers from transient failures" (duas falhas e sucesso na terceira) e "reverts the approval to pending when the charge fails 3 times" (três falhas, resposta 502 e aprovação desfeita).
- No teste real, a primeira cobrança foi gerada com sucesso na primeira tentativa a cada aprovação. Antes disso, uma falha real do Asaas (split maior que o valor líquido) esgotou as tentativas e a aprovação voltou para pendente, como previsto, e o motivo passou a aparecer no log.

### Riscos e limitações observados

- **Risco (já aceito na seção 4.3):** o repasse por split é instantâneo, então o estorno depende de saldo na conta da plataforma. Sem saldo, o Asaas recusa (visto no teste: "não há saldo suficiente") e o sistema tenta de novo com espera crescente.
- **Ponto de sensibilidade:** o Asaas exige autorização para criar estorno de PIX. Sem configurar o mecanismo de validação por webhook, o estorno fica em `AWAITING_CRITICAL_ACTION_AUTHORIZATION` até alguém autorizar no painel. A configuração está documentada em `Codigo/api/README.md`.
- **Limitação do sandbox:** quando o pagamento é simulado pelo painel ("Confirmar pagamento"), a conta pagadora é fictícia e o Asaas cancela a devolução. Para ver o estorno concluir, o pagamento precisa ser feito por outra conta do sandbox, como neste teste.
- **Trade-off:** o estorno só é marcado como concluído quando o Asaas termina a devolução, não quando aceita o pedido. Isso evita informar uma devolução que ainda pode ser cancelada.

### Como reproduzir

1. Criar duas contas no aplicativo (motorista com carteira ativa e passageira) com CPF válido e publicar uma carona.
2. A passageira pede a vaga; o motorista aprova. A passageira abre "Pagar com PIX" e copia o código.
3. Pagar o código com Pix Copia e Cola por **outra conta do sandbox do Asaas** que tenha saldo.
4. Cancelar a solicitação no aplicativo e conferir, no Asaas, o estorno em `DONE` e, no banco, a cobrança `refunded`.

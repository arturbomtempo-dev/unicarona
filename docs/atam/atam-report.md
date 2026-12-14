# Relatório técnico: método ATAM (Architecture Tradeoff Analysis Method)

**Projeto:** UniCarona  
**Data:** 03/12/2026  
**Disciplina:** Trabalho Interdisciplinar: Aplicações Distribuídas

Medições e evidências de cada cenário: [seção 9](../09-architecture-evaluation.md).

## 1. Resumo Executivo

O UniCarona é uma plataforma de caronas entre estudantes universitários, com aplicativo Android (React Native e Expo), painel web (Nuxt) e uma API em NestJS publicada no Render. Os dados ficam no Supabase (PostgreSQL com PostGIS, Realtime e Storage), os eventos assíncronos passam pelo RabbitMQ (CloudAMQP) e o pagamento PIX, com estorno automático, é feito pelo Asaas. A avaliação foi motivada por três pontos do negócio: o dinheiro do passageiro (pagamento e estorno não podem se perder), a confiança na corrida (o passageiro precisa ver o motorista chegando) e a segurança dos dados de estudantes. O grupo aplicou o ATAM aos seis requisitos não funcionais (RNF001 a RNF006), transformados nos cenários C-01 a C-06, e mediu cada um com ferramentas reais (k6, SSL Labs, testes automatizados e um script de medição do Realtime). Os seis cenários foram atendidos: busca com média de 296 ms para 20 usuários (limite de 3 s), localização entregue a cada 5,8 s no pior caso, de ponta a ponta com o aplicativo e a API no Render (limite de 10 s), estorno disparado 2 s após o cancelamento (limite de 2 min), TLS 1.3 com nota A no SSL Labs e senhas com bcrypt. O principal risco encontrado é a dependência de um único provedor gratuito para banco, Realtime e Storage: em 02/12/2026 o Supabase ficou cerca de duas horas fora do ar e o sistema inteiro parou junto.

## 2. Objetivos de Negócio e Direcionadores Arquiteturais

O objetivo do UniCarona é reduzir o custo e a insegurança do deslocamento de estudantes, ligando quem oferece vaga a quem precisa dela dentro da comunidade acadêmica. O projeto tem custo zero de operação (serviços em plano gratuito) e atende apenas Android. Desses objetivos saem os direcionadores de qualidade abaixo.

- **Direcionador 1:** Segurança dos dados dos estudantes: toda comunicação cifrada (RNF001) e senhas nunca guardadas em texto puro (RNF004).
- **Direcionador 2:** Confiabilidade das transações financeiras: a cobrança PIX resiste a falhas do gateway (RNF002) e o estorno sai sozinho e rápido (RNF006).
- **Direcionador 3:** Desempenho da busca no horário de pico das aulas, com vários estudantes buscando ao mesmo tempo (RNF003).
- **Direcionador 4:** Tempo real na corrida: o passageiro acompanha a posição do motorista com atraso pequeno (RNF005).
- **Direcionador 5:** Custo zero: só serviços gratuitos, o que limita escolhas de infraestrutura e cria parte dos riscos.

## 3. Topologia e Abordagem da Arquitetura

A arquitetura é cliente-servidor em camadas, com o back-end como monolito modular (módulos de Usuários, Caronas, Solicitações, Trajeto, Avaliações, Notificações e Pagamentos numa só API) e processamento assíncrono por publish/subscribe. A figura mostra a visão geral: clientes, API, mensageria, dados e serviços externos.

![Visão geral da arquitetura](../diagrams/architecture-light.png)

| Componente / Camada | Tecnologia Proposta | Papel Estrutural e Mecanismo de Comunicação |
| --- | --- | --- |
| Clientes (apresentação) | React Native com Expo (Android) e Nuxt 4 (web) | Interfaces do passageiro e do motorista. Chamam a API por HTTPS (REST, token JWT). O app do motorista envia o GPS a cada 5 s; o do passageiro assina o canal do Supabase Realtime por WebSocket. |
| API (back-end) | NestJS em TypeScript, hospedada no Render (plano gratuito) | Ponto único de entrada HTTPS. Autentica, valida e encaminha para o módulo de domínio. O TLS termina no Render; a API redireciona HTTP para HTTPS e envia HSTS. |
| Mensageria | RabbitMQ no CloudAMQP, exchange topic e filas duráveis | Desacopla pagamentos, notificações e caronas. O worker de eventos, no mesmo processo da API, consome as filas por AMQP e chama de volta os módulos. |
| Banco de dados | Supabase PostgreSQL com PostGIS, via Drizzle ORM | Armazenamento relacional único (usuários, caronas, solicitações, pagamentos). Busca geográfica com ST_DWithin e índices GiST. Acesso só pela API, por TCP/IP. |
| Tempo real | Supabase Realtime (broadcast) | A API publica cada posição do motorista num canal secreto; o Realtime entrega por WebSocket aos passageiros conectados, sem guardar a mensagem. |
| Serviços externos | Asaas (PIX), LocationIQ (mapas), Firebase Cloud Messaging (push), Brevo (e-mail) | Consumidos por REST pela API. O Asaas gera a cobrança, faz o split ao motorista e o estorno, e confirma por webhook. |

## 4. Árvore de Utilidade e Inventário de Cenários

A árvore de utilidade parte da utilidade do sistema e se divide nos atributos de segurança, confiabilidade e desempenho, com um cenário por requisito não funcional. A prioridade indica a importância para o negócio e a dificuldade de atender.

```mermaid
flowchart LR
    U[Utilidade] --> S[Segurança]
    U --> C[Confiabilidade]
    U --> D[Desempenho]
    S --> C01[C-01 HTTPS/TLS]
    S --> C04[C-04 bcrypt]
    C --> C02[C-02 Retentativa do PIX]
    C --> C06[C-06 Estorno em até 2 min]
    D --> C03[C-03 Busca abaixo de 3 s]
    D --> C05[C-05 Localização em até 10 s]
```

| ID | Atributo de Qualidade | Descrição do Cenário (Estímulo, Ambiente e Resposta) | Prioridade (Negócio / Dificuldade) |
| --- | --- | --- | --- |
| C-01 | Segurança (RNF001) | Estímulo: um cliente acessa a API por http:// ou negocia a conexão. Ambiente: API publicada no Render, operação normal. Resposta: redirecionamento para https://, conexão em TLS 1.2 ou superior com certificado válido. Medido: 301 para HTTPS, TLS 1.3, nota A/A+ no SSL Labs. | Alta / Baixa |
| C-02 | Confiabilidade (RNF002) | Estímulo: o Asaas falha ou demora ao gerar o QR code PIX na aprovação de uma vaga. Ambiente: operação normal com gateway instável. Resposta: até 3 tentativas de no máximo 3 s cada; se todas falharem, a aprovação volta para pendente. Medido em teste de integração (recupera na 3ª tentativa e desfaz após 3 falhas). | Alta / Média |
| C-03 | Desempenho (RNF003) | Estímulo: 20 usuários buscam caronas ao mesmo tempo, sem pausa, por 60 s. Ambiente: API ligada ao banco do Supabase com 200 caronas no trajeto. Resposta: tempo médio abaixo de 3 s, sem erros. Medido com k6: média 296 ms, p95 338 ms, 0 erros em 4.031 requisições. | Alta / Média |
| C-04 | Segurança (RNF004) | Estímulo: um usuário se cadastra ou troca a senha. Ambiente: operação normal. Resposta: a senha é gravada só como hash bcrypt e nunca volta na resposta. Medido em testes: hash $2b$12$ e resposta sem o campo de senha. | Alta / Baixa |
| C-05 | Desempenho (RNF005) | Estímulo: o motorista em corrida envia a posição do GPS. Ambiente: corrida em andamento, passageiro com a tela de acompanhamento aberta. Resposta: a posição chega ao passageiro em no máximo 10 s. Medido de ponta a ponta (motorista no emulador, passageiro no celular, API no Render): intervalo médio de 5,2 s e máximo de 5,8 s, 24 posições em 2 min. Na medição local, entrega média de 508 ms e nenhuma perdida. | Alta / Alta |
| C-06 | Desempenho e confiabilidade (RNF006) | Estímulo: o passageiro cancela uma solicitação já paga. Ambiente: produção de teste com Asaas em sandbox. Resposta: a chamada de estorno é disparada em até 2 min, de forma assíncrona. Medido: estorno criado 2 s após o cancelamento e concluído em 47 s. | Alta / Alta |

## 5. Inventário Analítico Rastreável (Saídas do ATAM)

Os achados abaixo vêm do cruzamento dos cenários C-01 a C-06 com a topologia da seção 3 e com as medições da seção 9 da documentação do projeto.

### Riscos Identificados (R)

- **R-01: Ponto único de falha no Supabase**  
  Cenários afetados: C-03, C-05, C-06 | Componente crítico: Supabase (banco, Realtime e Storage)  
  Descrição técnica: Banco, canal de tempo real e arquivos estão no mesmo provedor gratuito, sem réplica nem alternativa. Em 02/12/2026 o banco ficou cerca de duas horas fora (erro "tenant/user not found", status "Coming up") e login, busca, acompanhamento e pagamento pararam juntos.
- **R-02: Partida a frio do Render**  
  Cenários afetados: C-03, C-05 | Componente crítico: API no Render (plano gratuito)  
  Descrição técnica: Sem tráfego, a instância gratuita é desligada e a primeira requisição espera a API subir de novo, levando dezenas de segundos. Nesse momento a busca passa de 3 s e a primeira posição da corrida pode passar de 10 s.
- **R-03: Estorno depende de saldo da plataforma**  
  Cenários afetados: C-06 | Componente crítico: Módulo de Pagamentos e Asaas  
  Descrição técnica: O split repassa o valor ao motorista na hora, então o estorno sai do saldo da conta da plataforma. Sem saldo, o Asaas recusa o estorno; o sistema tenta de novo com espera crescente, mas o dinheiro do passageiro fica preso até haver saldo.
- **R-04: Entrega da localização sem garantia**  
  Cenários afetados: C-05 | Componente crítico: Supabase Realtime (broadcast)  
  Descrição técnica: O broadcast não guarda mensagens: o passageiro que perde a conexão perde as posições do período. A tela se recupera pela rota GET de acompanhamento, que traz a última posição, mas o trajeto intermediário não é reenviado.

### Pontos de Não-Risco (NR)

- **NR-01: Comunicação cifrada**  
  Cenários afetados: C-01  
  Descrição técnica: O Render termina o TLS 1.3 com certificado válido, a API redireciona HTTP para HTTPS (exceto o health check) e o helmet envia HSTS, então o cliente não volta a tentar HTTP. Nota A/A+ no SSL Labs.
- **NR-02: Senhas protegidas**  
  Cenários afetados: C-04  
  Descrição técnica: O PasswordHasher usa bcrypt com custo 12 e a senha nunca é serializada na resposta, coberto por testes unitários e de integração.
- **NR-03: Busca escalável**  
  Cenários afetados: C-03  
  Descrição técnica: A busca filtra no banco com ST_DWithin sobre índices GiST e limita a 50 resultados, então o custo não cresce com o total de caronas. Com 20 usuários a média ficou em 10% do limite.
- **NR-04: Cobrança resistente a falhas**  
  Cenários afetados: C-02  
  Descrição técnica: Retentativa com limite de tempo (3 x 3 s) e desfazer a aprovação quando tudo falha: a vaga nunca fica presa sem forma de pagar.
- **NR-05: Estorno que não se perde**  
  Cenários afetados: C-06  
  Descrição técnica: O estorno é um evento persistente numa fila durável do RabbitMQ; se a API cair, ele é consumido quando ela voltar, e um agendador republica eventos perdidos.

### Tradeoffs Técnicos (T)

- **T-01: Segurança da senha vs. tempo de login**  
  Cenários afetados: C-04  
  Descrição técnica: bcrypt com custo 12 custa cerca de 250 ms por hash. Custo maior protege melhor contra força bruta, mas deixa cadastro e login mais lentos e consome CPU da instância gratuita. A equipe ficou com 12, o valor recomendado atual.
- **T-02: Confiabilidade da cobrança vs. tempo da aprovação**  
  Cenários afetados: C-02  
  Descrição técnica: As 3 tentativas de 3 s deixam a cobrança resistente a falhas passageiras, mas, no pior caso, o motorista espera até cerca de 9 s pela aprovação. A equipe preferiu a confiabilidade.
- **T-03: Latência vs. garantia de entrega na localização**  
  Cenários afetados: C-05  
  Descrição técnica: O broadcast do Realtime entrega rápido (média de 508 ms) e sem guardar histórico, mas sem garantia de entrega. Uma fila daria garantia, mas com mais atraso e custo. Para a posição do carro, a mais nova substitui a anterior, então a equipe escolheu a latência.
- **T-04: Simplicidade do monolito modular vs. escalar por módulo**  
  Cenários afetados: C-03, C-05  
  Descrição técnica: Uma só API é simples de implantar e cabe no plano gratuito, mas busca, rastreamento e pagamentos sobem e caem juntos e não escalam separado. A divisão em módulos deixa a extração possível mais adiante.
- **T-05: Consistência do estorno vs. retorno rápido ao usuário**  
  Cenários afetados: C-06  
  Descrição técnica: O estorno só aparece como concluído quando o Asaas termina a devolução (DONE), não quando aceita o pedido. O usuário espera mais pela confirmação (47 s no teste), mas nunca vê uma devolução que depois é cancelada.

### Pontos de Sensibilidade (S)

- **S-01: Intervalo de envio da localização (SEND_INTERVAL_MS = 5 s)**  
  Descrição técnica: O intervalo medido entre atualizações é o próprio intervalo de envio mais a variação do aparelho e da rede (máximo de 5,8 s de ponta a ponta). Passar o valor para algo perto de 10 s faz o C-05 falhar; diminuir muito aumenta bateria, dados móveis e escritas no banco.
- **S-02: Custo do bcrypt (BCRYPT_COST = 12)**  
  Descrição técnica: Cada ponto a mais dobra o tempo do hash. Com custo 14 o login passaria de 1 s e, sob vários logins simultâneos, a CPU da instância gratuita viraria gargalo para as outras rotas.
- **S-03: Raio da busca e limite de resultados (ST_DWithin e MAX_SEARCH_RESULTS = 50)**  
  Descrição técnica: Aumentar o raio ou remover o limite faz cada busca ler e serializar muito mais linhas, afetando direto o tempo do C-03.
- **S-04: Limite de tempo e tentativas da cobrança (CHARGE_REQUEST_TIMEOUT_MS e CHARGE_MAX_ATTEMPTS)**  
  Descrição técnica: Um limite menor aumenta a chance de desistir de uma cobrança que daria certo; um maior deixa o motorista esperando. Mudar esses dois valores altera o C-02 por inteiro.

## 6. Plano de Ação e Recomendações Técnicas

As ações abaixo tratam os riscos da seção anterior, respeitando a restrição de custo zero.

- **Ação de Curto Prazo (Mitigação Crítica):** Monitorar a rota /api/health com um serviço gratuito de uptime, que avisa a equipe quando o Supabase ou a API caem e mantém a instância do Render acordada nos horários de uso (R-01, R-02). Mostrar no aplicativo uma mensagem clara de indisponibilidade em vez de erro genérico. Manter saldo mínimo na conta da plataforma no Asaas para cobrir estornos (R-03).
- **Ação de Médio/Longo Prazo:** Ter backup periódico do banco fora do Supabase e um roteiro de restauração testado (R-01). Medir o C-05 com o GPS real de um celular em movimento, e repetir o teste de carga do C-03 contra o Render (R-02). Se o uso crescer, migrar para um plano pago ou provedor com réplica e extrair o módulo de Trajeto como serviço próprio (T-04). Avaliar guardar o trajeto completo para reenviar ao passageiro que reconecta (R-04).

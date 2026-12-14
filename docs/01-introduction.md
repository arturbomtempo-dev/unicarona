<a name="introduction"></a>

# 1. Apresentação

O deslocamento diário de estudantes universitários entre suas residências e as instituições de ensino superior constitui um dos principais desafios de mobilidade urbana nos centros urbanos e regiões metropolitanas. Com a descentralização dos campi universitários e a atração de discentes residentes em cidades e bairros periféricos, milhares de alunos realizam trajetos pendulares diários, enfrentando uma malha de transporte público frequentemente caracterizada por superlotação, itinerários indiretos, baixa frequência de horários (especialmente no turno da noite) e tarifas cumulativas. De acordo com dados da Associação Nacional de Transportes Públicos (ANTP) [1], os gastos com deslocamento podem comprometer de 15% a mais de 25% da renda familiar de jovens estudantes, sem contar o desgaste físico decorrente de horas despendidas no trânsito.

Paralelamente, estudantes proprietários de veículos particulares enfrentam custos crescentes de abastecimento e manutenção veicular. Em sua grande maioria, esses automóveis trafegam com assentos ociosos: relatórios sobre a mobilidade urbana no Brasil [1] apontam que a taxa média de ocupação dos veículos individuais de passeio nas cidades brasileiras varia entre 1,2 e 1,4 ocupante por viagem.

Embora a prática da carona solidária seja uma alternativa consagrada para otimizar rotas e mitigar custos, sua operacionalização ocorre predominantemente por meios informais e descentralizados, como murais físicos ou grupos em aplicativos de mensagens instantâneas (WhatsApp e Telegram). Nesses canais, inexistem mecanismos de verificação de identidade, garantias de pagamento ou rastreabilidade de rotas, gerando incertezas, cancelamentos imprevistos e, sobretudo, receios relacionados à segurança pessoal, aspecto crítico para o público discente, em especial para mulheres que transitam em horários noturnos.

Nesse contexto, surge a proposta do **UniCarona**, uma plataforma tecnológica voltada a estruturar e intermediar caronas compartilhadas de forma confiável e restrita à comunidade universitária. Ao conectar motoristas e passageiros que realizam trajetos semelhantes mediante verificação de vínculo acadêmico institucional, o sistema viabiliza o rateio justo dos custos de viagem, amplia o conforto e a previsibilidade nos trajetos e contribui para a sustentabilidade e a integração da comunidade discente.

<a name="problem"></a>

## 1.1. Problema

O problema central abordado neste trabalho é a **ineficiência, o elevado custo financeiro e a insegurança nos deslocamentos diários de estudantes universitários**, decorrentes das seguintes limitações do cenário atual:

1. **Custo financeiro expressivo e desbalanceado**: Alunos que dependem de transporte público enfrentam gastos elevados com passagens (frequentemente com necessidade de integração entre múltiplas linhas ou cidades), enquanto estudantes que utilizam veículos próprios arcam sozinhos com o custo integral de combustível, pedágios e desgaste veicular.
2. **Ineficiência logística e perda de tempo útil**: O transporte coletivo muitas vezes não atende às rotas acadêmicas diretas ou opera com intervalos longos, provocando atrasos no início das aulas e esperas prolongadas em pontos de embarque após o término do turno letivo.
3. **Insegurança e vulnerabilidade nos trajetos**: A permanência em paradas de ônibus em horários de pouca movimentação, somada à falta de iluminação ou de policiamento nos entornos universitários, expõe os estudantes a riscos de violência urbana e furtos.
4. **Informalidade e falta de confiabilidade nas caronas convencionais**: As tentativas de organização de caronas por redes sociais e grupos de mensagens sofrem com falta de confirmação formal, inadimplência no pagamento combinado, desistências de última hora e, principalmente, ausência de validação da identidade de quem está ofertando ou solicitando a carona.
5. **Subutilização da capacidade veicular**: A circulação de veículos particulares com apenas um ocupante sobrecarrega a infraestrutura viária e eleva a pegada de carbono do ecossistema acadêmico.

<a name="objectives"></a>

## 1.2. Objetivos do trabalho

Esta seção estabelece os objetivos do trabalho, definindo como meta principal o desenvolvimento do sistema de software **UniCarona** e detalhando os objetivos específicos necessários para a concepção, implementação e integração dos seus módulos funcionais e operacionais.

### 1.2.1. Objetivo Geral

Desenvolver uma plataforma de software (composta por aplicativo mobile e painel web) denominada **UniCarona**, destinada a conectar estudantes universitários para oferta, busca e realização de caronas compartilhadas com rateio de custos e validação de vínculo acadêmico institucional.

### 1.2.2. Objetivos Específicos

- **Conectar motoristas e passageiros**: Intermediar o encontro de estudantes universitários que possuem origens, destinos e horários de deslocamento semelhantes entre suas residências e as instituições de ensino.
- **Implementar autenticação institucional e validação de segurança**: Desenvolver mecanismo de cadastro e login restrito a e-mails acadêmicos com domínio `.edu.br`, garantindo uma comunidade confiável e mitigando riscos de segurança pessoal.
- **Desenvolver o módulo de publicação e reserva de caronas**: Permitir que condutores anunciem viagens com preço fixo e sugestões de endereço (autocomplete), e que passageiros pesquisem e reservem vagas disponíveis.
- **Integrar sistema automatizado de rateio financeiro via PIX**: Integrar gateway financeiro (Asaas) em ambiente de subcontas para geração dinâmica de QR Code PIX com prazo de expiração e execução de estornos automáticos em cancelamentos.
- **Implementar rastreamento em tempo real e mensageria**: Desenvolver o acompanhamento da localização do veículo em tempo real via WebSockets (Supabase Realtime) e fila de mensageria assíncrona (RabbitMQ / CloudAMQP) para comunicação eficiente de eventos.
- **Prover sistema de notificações e avaliação mútua**: Notificar usuários sobre o status da carona (aprovação, rejeição, lembrete de embarque e cancelamentos) e viabilizar avaliação mútua após a viagem para consolidação da reputação.
- **Construir arquitetura modular e de baixo custo**: Estruturar a solução utilizando backend em NestJS (Node.js), front-end mobile em React Native (Expo) e painel web em Nuxt (Vue.js/TypeScript), com deploy em serviços de nuvem gratuitos, fundamentando-se nas diretrizes de engenharia e arquitetura de software [2, 3, 4].

<a name="definitions"></a>

## 1.3. Definições e Abreviaturas

A Tabela 1 apresenta as principais siglas, abreviaturas e conceitos técnicos empregados ao longo deste documento arquitetural.

**Tabela 1 – Definições, Siglas e Abreviaturas**

| **Sigla / Termo**       | **Definição / Significado**                                                                                                                                                                          |
| :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **API**                 | _Application Programming Interface_. Conjunto de rotinas e padrões de programação para acesso a um aplicativo de software ou plataforma web.                                                         |
| **Asaas**               | Plataforma e instituição de pagamento utilizada como gateway para cobrança, divisão de valores e liquidação de transferências via PIX.                                                               |
| **BaaS**                | _Backend as a Service_. Modelo de computação em nuvem que fornece aos desenvolvedores uma forma de conectar seus aplicativos a serviços backend (ex: banco de dados, autenticação).                  |
| **CloudAMQP**           | Serviço gerenciado de mensageria em nuvem baseado no protocolo AMQP / RabbitMQ.                                                                                                                      |
| **Drizzle ORM**         | Biblioteca de mapeamento objeto-relacional para TypeScript, utilizada pelo back-end para consultar o banco de dados e versionar as alterações de schema por meio de migrations.                      |
| **FCM**                 | _Firebase Cloud Messaging_. Serviço multiplataforma do Google para envio confiável de notificações push e mensagens para dispositivos móveis.                                                        |
| **GPS**                 | _Global Positioning System_. Sistema de navegação por satélite utilizado para obter coordenadas geográficas em tempo real.                                                                           |
| **HTTPS / TLS**         | _Hypertext Transfer Protocol Secure / Transport Layer Security_. Protocolo de comunicação segura que criptografa dados transmitidos na web.                                                          |
| **Jest**                | Framework de testes automatizados para JavaScript e TypeScript, adotado no aplicativo mobile por meio do preset jest-expo.                                                                           |
| **JWT**                 | _JSON Web Token_. Padrão aberto (RFC 7519) utilizado para compartilhamento seguro de declarações de identidade e autenticação entre cliente e servidor.                                              |
| **LocationIQ**          | Serviço e API de geocodificação direta, reversa e busca de endereços com funcionalidade de autocompletar, usado também no cálculo de rotas de carro.                                                 |
| **MapLibre**            | Biblioteca de código aberto para exibir mapas interativos, usada no aplicativo mobile para mostrar o trajeto da corrida sem depender do Google Maps.                                                 |
| **NestJS**              | Framework Node.js para construção de aplicações de servidor em TypeScript, organizado em módulos e baseado em injeção de dependências, utilizado no back-end da solução.                             |
| **Nuxt**                | Framework progressivo baseado em Vue.js para desenvolvimento de aplicações web modernas com TypeScript, renderização otimizada e arquitetura modular.                                                |
| **OpenFreeMap**         | Serviço gratuito, sem chave de acesso, que fornece os desenhos do mapa (ruas, bairros e nomes) a partir dos dados abertos do OpenStreetMap.                                                          |
| **ORM**                 | _Object-Relational Mapping_. Técnica e biblioteca que representa as tabelas do banco relacional como estruturas da linguagem de programação, evitando a escrita manual de SQL em toda consulta.      |
| **PaaS**                | _Platform as a Service_. Modelo de serviço em nuvem que fornece um ambiente de plataforma para desenvolvimento e execução de aplicações sem a complexidade de gerenciar a infraestrutura subjacente. |
| **PIX**                 | Meio de pagamento instantâneo brasileiro criado pelo Banco Central do Brasil, baseado em transferências monetárias eletrônicas em tempo real.                                                        |
| **PostgreSQL**          | Sistema gerenciador de banco de dados relacional e objeto-relacional de código aberto.                                                                                                               |
| **React Native / Expo** | Framework e conjunto de ferramentas para desenvolvimento de aplicações móveis multiplataforma nativas usando JavaScript e React.                                                                     |
| **RF / RNF**            | Requisito Funcional / Requisito Não Funcional.                                                                                                                                                       |
| **Supabase**            | Plataforma de desenvolvimento backend baseada em PostgreSQL com recursos integrados de banco de dados relacional, autenticação e comunicação em tempo real via WebSockets.                           |
| **UniCarona**           | Sistema de software composto por aplicação mobile e painel web voltado para a oferta, solicitação e gerenciamento de caronas universitárias.                                                         |
| **Vitest**              | Framework de testes automatizados para JavaScript e TypeScript, executor padrão do NestJS e do Nuxt, adotado no back-end e no front-end web.                                                         |
| **WebSocket**           | Tecnologia de comunicação bidirecional e full-duplex sobre um único canal TCP, utilizada para interações em tempo real.                                                                              |

---

<a name="references"></a>

# REFERÊNCIAS

**[1]** - ASSOCIAÇÃO NACIONAL DE TRANSPORTES PÚBLICOS - ANTP. **Sistema de Informações da Mobilidade Urbana da ANTP - Relatório Geral 2020/2021**. São Paulo: ANTP, 2022. Disponível em: <http://www.antp.org.br>. Acesso em: 31 ago. 2026.

**[2]** - BASS, Len; CLEMENTS, Paul; KAZMAN, Rick. **Software Architecture in Practice**. 4. ed. Boston: Addison-Wesley, 2021. 448 p. ISBN 9780136886006.

**[3]** - PRESSMAN, Roger S.; MAXIM, Bruce R. **Engenharia de Software: uma abordagem profissional**. 9. ed. Porto Alegre: AMGH, 2021. 896 p. ISBN 9786558040101.

**[4]** - SOMMERVILLE, Ian. **Engenharia de Software**. 10. ed. São Paulo: Pearson Education do Brasil, 2019. 768 p. ISBN 9788543024974.

---

Esta seção contou com apoio de inteligência artificial para redação, revisão, levantamento contextual e formatação textual, com decisões, validação e revisão final da autora.

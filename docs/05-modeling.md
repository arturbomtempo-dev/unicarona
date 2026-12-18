<a name="modeling"></a>

# 5. Modelagem e Projeto Arquitetural

A Figura 1 apresenta a visão geral da solução do UniCarona. O objetivo do diagrama é mostrar a macroarquitetura do sistema de forma simples, evidenciando por onde passa uma requisição do usuário até alcançar os dados e os serviços externos, sem detalhar a estrutura interna de cada parte.

A plataforma é acessada por dois clientes: uma aplicação web em Nuxt (Vue 3 com TypeScript), que funciona como painel do estudante, e um aplicativo mobile em React Native com Expo, por onde ocorrem a busca de caronas, o acompanhamento da corrida e o pagamento. Ambos consomem a mesma API e sempre por HTTPS, atendendo à exigência de que toda a comunicação entre cliente e servidor seja criptografada (RNF001).

O back-end é um monolito modular construído em NestJS. Ele expõe um ponto único de entrada HTTP, responsável pela autenticação por token JWT, e encaminha cada requisição ao módulo de domínio correspondente: Usuários, Caronas, Solicitações, Trajeto em Tempo Real, Avaliações, Notificações ou Pagamentos. Os módulos são separados por responsabilidade, mas implantados como uma única aplicação, o que reduz a complexidade de operação nesta fase do projeto e ainda permite extrair um módulo como serviço independente no futuro, sem alterar os clientes.

Os dados ficam em uma base relacional única no Supabase (PostgreSQL), acessada pela API via TCP/IP. Já no acompanhamento da corrida em tempo real, o aplicativo do motorista envia cada posição à API, e o módulo de Trajeto a guarda e a publica no Supabase Realtime, que entrega a atualização por WebSocket diretamente ao aplicativo do passageiro conectado naquele momento. Só a API publica no canal, e só o motorista e os passageiros aprovados recebem o nome dele.

As operações que não exigem resposta imediata são publicadas como eventos em filas AMQP no RabbitMQ (CloudAMQP). Um worker de eventos consome essas filas e executa o processamento assíncrono, que abrange o envio de notificações push, a confirmação de pagamento, a liberação automática de vagas e os cancelamentos por expiração, devolvendo o resultado aos módulos correspondentes.

Por fim, o sistema integra-se por REST a três serviços externos: o Asaas, gateway de pagamento PIX com subcontas para os motoristas; o LocationIQ, usado na geocodificação, no autocomplete de endereços e no cálculo das rotas de carro do trajeto em tempo real; e o Firebase Cloud Messaging, responsável pela entrega das notificações push nos dispositivos.

![Visão Geral da Solução](diagrams/architecture.png "Visão Geral da Solução")

**Figura 1: Visão Geral da Solução. Fonte: o próprio autor.**

## 5.1. Histórias de Usuário

As histórias desta seção traduzem para a linguagem do usuário os 41 requisitos funcionais especificados na Seção 4.1, no formato **"Eu como... / Quero ou preciso... / Para..."**. Elas foram escritas a partir das personas definidas na Seção 2.3 (**Camila Ribeiro**, estudante de Administração que usa a plataforma como **passageira**, e **Bruno Andrade**, estudante de Engenharia Civil que a usa como **motorista**) e do papel genérico de **usuário**, que representa qualquer estudante autenticado, já que no UniCarona uma mesma conta atua nos dois papéis (RF001).

Na redação foram observados os critérios de qualidade **INVEST**:

- **Independente:** cada história pode ser priorizada e desenvolvida separadamente, sem depender da conclusão de outra história do mesmo épico.
- **Negociável:** a história descreve a necessidade e o valor, não a solução técnica, deixando o "como" para o projeto arquitetural das Seções 5.2 e 5.3.
- **Valiosa:** toda história entrega um benefício percebido pela passageira, pelo motorista ou por ambos, e não apenas um comportamento interno da plataforma.
- **Estimável:** o escopo de cada história é suficientemente claro para ser estimado pela equipe no planejamento das Sprints 4 e 5.
- **Pequena:** requisitos mais extensos foram desdobrados em mais de uma história: o RF011, por exemplo, originou histórias distintas para a publicação do anúncio e para a visualização do valor total que o passageiro pagará.
- **Testável:** cada história descreve um resultado observável, que pode ser desdobrado em critérios de aceitação verificáveis no backlog das Sprints 4 e 5.

Os requisitos que a Seção 4.1 atribui ao **sistema** (RF003, RF007 a RF009, RF022 a RF029 e RF039 a RF041) foram reescritos aqui sob a ótica de quem se beneficia deles, evitando a formulação "como sistema, eu quero", que não expressa valor para um usuário real. As histórias estão agrupadas em sete épicos, alinhados aos módulos da API apresentados no diagrama de componentes da Seção 5.2.

### Épico 1: Conta e identidade acadêmica

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                                        | **PARA...** `MOTIVO/VALOR`                                                                          | **RF**              |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------- |
| US01   | Usuário                  | Criar uma única conta informando nome completo, foto, e-mail acadêmico, universidade, senha, telefone e CPF  | Usar a plataforma tanto como passageiro quanto como motorista, sem manter dois cadastros            | RF001               |
| US02   | Usuário                  | Entrar na plataforma com meu e-mail acadêmico e senha                                                        | Acessar minhas caronas pelo aplicativo mobile ou pelo painel web                                    | RF002               |
| US03   | Passageira (Camila)      | Que o cadastro só seja concluído com e-mail de domínio institucional (`.edu.br`)                             | Ter certeza de que só embarco com pessoas da comunidade acadêmica                                   | RF003               |
| US04   | Usuário                  | Encerrar minha sessão ao terminar de usar o aplicativo                                                       | Impedir que outra pessoa acesse minha conta em um dispositivo compartilhado ou perdido              | RF004               |
| US05   | Usuário                  | Editar meu perfil (nome, universidade, foto, telefone e CPF)                                                 | Manter atualizadas as informações pelas quais os outros estudantes me identificam                   | RF006               |
| US06   | Usuário                  | Excluir definitivamente minha conta e meus dados da plataforma                                               | Deixar de usar o serviço sem que meus dados pessoais continuem armazenados                          | RF005               |
| US07   | Usuário                  | Decidir se concedo ao aplicativo acesso à minha localização, às notificações e às imagens do meu dispositivo | Manter o controle sobre os dados do meu celular, liberando apenas o necessário para usar as caronas | RF007, RF008, RF009 |

### Épico 2: Oferta de caronas

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                                                                               | **PARA...** `MOTIVO/VALOR`                                                              | **RF** |
| ------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------ |
| US08   | Motorista (Bruno)        | Cadastrar minha carteira de recebimento antes de publicar qualquer carona                                                                           | Receber o rateio direto na minha conta, sem precisar cobrar os passageiros pessoalmente | RF010  |
| US09   | Motorista (Bruno)        | Publicar um anúncio informando origem e destino com sugestão automática de endereço, horário de partida, vagas disponíveis, placa e modelo do carro | Divulgar o trajeto que já faço todos os dias e ocupar os lugares que hoje viajam vazios | RF011  |
| US10   | Motorista (Bruno)        | Visualizar o valor total que o passageiro pagará, correspondente ao preço fixo da carona somado à taxa de transação do gateway                      | Saber exatamente quanto sai do bolso do passageiro antes de publicar o anúncio          | RF011  |
| US11   | Motorista (Bruno)        | Editar as informações de um anúncio já publicado, exceto o preço, que é fixo e igual para todas as caronas                                          | Corrigir horário, vagas ou dados do veículo sem precisar cancelar e recriar a carona    | RF012  |
| US12   | Motorista (Bruno)        | Cancelar um anúncio de carona                                                                                                                       | Retirar da busca uma viagem que não vou mais realizar                                   | RF013  |

### Épico 3: Busca, solicitação e confirmação

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                         | **PARA...** `MOTIVO/VALOR`                                             | **RF** |
| ------ | ------------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------ |
| US13   | Passageira (Camila)      | Pesquisar caronas disponíveis por data, origem e destino, com sugestão automática de endereço | Encontrar rapidamente quem já faz um trajeto parecido com o meu        | RF014  |
| US14   | Passageira (Camila)      | Consultar o perfil e a reputação do motorista antes de solicitar a vaga                       | Decidir com quem me sinto segura para embarcar, principalmente à noite | RF015  |
| US15   | Passageira (Camila)      | Solicitar uma vaga na carona escolhida                                                        | Reservar meu lugar no trajeto que atende à minha necessidade           | RF016  |
| US16   | Motorista (Bruno)        | Consultar o perfil do passageiro que solicitou a carona                                       | Decidir com segurança quem entra no meu veículo                        | RF017  |
| US17   | Motorista (Bruno)        | Aprovar uma solicitação de carona                                                             | Garantir a vaga do passageiro e liberar o pagamento da viagem          | RF018  |
| US18   | Motorista (Bruno)        | Rejeitar uma solicitação de carona                                                            | Manter o controle sobre quem viaja comigo                              | RF019  |
| US19   | Passageira (Camila)      | Cancelar minha solicitação enquanto ela ainda não foi aprovada                                | Não ficar vinculada a uma carona que deixou de me atender              | RF020  |
| US20   | Passageira (Camila)      | Cancelar uma carona já aprovada até o momento em que o motorista indicar o início da corrida  | Desistir da viagem sem ser cobrada por um trajeto que não vou fazer    | RF021  |

### Épico 4: Pagamento e estorno

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                        | **PARA...** `MOTIVO/VALOR`                                                  | **RF**       |
| ------ | ------------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------ |
| US21   | Passageira (Camila)      | Receber um QR code PIX assim que minha solicitação for aprovada                              | Pagar antes da viagem e garantir a vaga que reservei                        | RF022        |
| US22   | Motorista (Bruno)        | Que o QR code do passageiro expire em 15 minutos e a vaga volte automaticamente para a busca | Não perder passageiros por causa de quem reserva e não confirma o pagamento | RF023, RF024 |
| US23   | Passageira (Camila)      | Receber o estorno automático quando a carona for cancelada                                   | Não ter prejuízo financeiro por uma viagem que não aconteceu                | RF026        |

### Épico 5: Corrida em tempo real

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                                                                          | **PARA...** `MOTIVO/VALOR`                                                         | **RF** |
| ------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------ |
| US24   | Motorista (Bruno)        | Indicar o início da corrida                                                                                                                    | Avisar aos passageiros que a viagem começou e que estou a caminho                  | RF030  |
| US25   | Passageira (Camila)      | Acompanhar a localização do motorista em tempo real, de 10 minutos antes do horário previsto até o fim da corrida                              | Saber quando ele está chegando e me sentir segura durante todo o trajeto           | RF032  |
| US26   | Motorista (Bruno)        | Indicar o fim da corrida                                                                                                                       | Registrar a conclusão da viagem e liberar a avaliação entre os participantes       | RF031  |
| US27   | Passageira (Camila)      | Que a carona seja cancelada e o valor estornado automaticamente se o motorista não iniciar a corrida em até 15 minutos após o horário previsto | Não ficar esperando indefinidamente nem pagar por uma viagem que não vai acontecer | RF039  |

### Épico 6: Notificações

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                  | **PARA...** `MOTIVO/VALOR`                                             | **RF** |
| ------ | ------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------ |
| US28   | Motorista (Bruno)        | Ser notificado assim que receber uma nova solicitação de carona                        | Avaliar e responder rapidamente, sem deixar o passageiro esperando     | RF041  |
| US29   | Passageira (Camila)      | Ser notificada quando minha solicitação for aprovada                                   | Efetuar o pagamento dentro do prazo e me preparar para a viagem        | RF027  |
| US30   | Passageira (Camila)      | Ser notificada quando minha solicitação for rejeitada                                  | Procurar outra carona a tempo, em vez de ficar aguardando uma resposta | RF028  |
| US31   | Passageira (Camila)      | Receber um lembrete 10 minutos antes do horário de início da carona                    | Chegar ao ponto de encontro no horário e não perder o embarque         | RF029  |
| US32   | Motorista (Bruno)        | Ser notificado quando uma vaga for liberada por falta de pagamento                     | Saber que ainda posso preencher aquele lugar antes da partida          | RF025  |
| US33   | Passageira (Camila)      | Ser notificada quando a carona for cancelada automaticamente por ausência do motorista | Buscar outra alternativa de transporte assim que o problema acontecer  | RF040  |

### Épico 7: Reputação, histórico e métricas

| **ID** | **EU COMO...** `PERSONA` | **QUERO/PRECISO...** `FUNCIONALIDADE`                                                                                                                                     | **PARA...** `MOTIVO/VALOR`                                                           | **RF** |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------ |
| US34   | Passageira (Camila)      | Avaliar o motorista depois da corrida                                                                                                                                     | Ajudar outros estudantes a saber em quem podem confiar                               | RF033  |
| US35   | Motorista (Bruno)        | Avaliar o passageiro depois da corrida                                                                                                                                    | Ajudar outros motoristas a saber quem costuma cumprir o combinado                    | RF034  |
| US36   | Passageira (Camila)      | Consultar meu histórico de caronas                                                                                                                                        | Acompanhar as viagens que já realizei e recuperar informações de trajetos anteriores | RF035  |
| US37   | Motorista (Bruno)        | Consultar meu histórico de caronas oferecidas                                                                                                                             | Acompanhar as viagens que já ofereci e manter o registro dos trajetos realizados     | RF036  |
| US38   | Motorista (Bruno)        | Visualizar um dashboard com o número de caronas oferecidas por trajeto, o número de passageiros transportados, minha nota média nas avaliações e o valor total arrecadado | Acompanhar meu desempenho e minha reputação como motorista na plataforma             | RF037  |
| US39   | Passageira (Camila)      | Visualizar um dashboard com o número de caronas realizadas, minha nota média nas avaliações e o valor total gasto em caronas                                              | Acompanhar meu uso da plataforma e o quanto tenho gastado com deslocamento           | RF038  |

### Rastreabilidade dos épicos

O quadro a seguir relaciona cada épico às histórias que o compõem, aos requisitos funcionais da Seção 4.1 e aos módulos da API apresentados na Seção 5.2.

| **Épico**                           | **Histórias** | **Requisitos funcionais**                | **Módulo (Seção 5.2)**          | **Prioridade** | **Sprint**    |
| ----------------------------------- | ------------- | ---------------------------------------- | ------------------------------- | -------------- | ------------- |
| 1. Conta e identidade acadêmica     | US01 a US07     | RF001 a RF009                            | Usuários                        | Essencial      | Sprint 3      |
| 2. Oferta de caronas                | US08 a US12     | RF010 a RF013                            | Pagamentos (RF010) e Caronas    | Essencial      | Sprint 4      |
| 3. Busca, solicitação e confirmação | US13 a US20     | RF014 a RF021                            | Caronas e Solicitações          | Essencial      | Sprint 4      |
| 4. Pagamento e estorno              | US21 a US23     | RF022, RF023, RF024, RF026               | Pagamentos e Caronas            | Essencial      | Sprint 5      |
| 5. Corrida em tempo real            | US24 a US27     | RF030, RF031, RF032, RF039               | Trajeto em tempo real e Caronas | Essencial      | Sprint 5      |
| 6. Notificações                     | US28 a US33     | RF025, RF027, RF028, RF029, RF040, RF041 | Notificações                    | Essencial      | Sprints 4 e 5 |
| 7. Reputação, histórico e métricas  | US34 a US39     | RF033 a RF038                            | Avaliações, Caronas e Usuários  | Desejável      | Sprint 5      |

As 39 histórias cobrem integralmente os 41 requisitos funcionais da Seção 4.1: nenhum requisito ficou sem história associada e nenhuma história introduz funcionalidade fora do escopo acordado, respeitando também as restrições arquiteturais da Seção 4.3, em especial o preço fixo e igual para todas as caronas, a ausência de chat, de denúncia de segurança, de caronas recorrentes e de múltiplos pontos de embarque.

## 5.2. Visão Lógica

A visão lógica do UniCarona é documentada por dois diagramas complementares. O diagrama de classes descreve a estrutura estática do domínio, ou seja, as entidades do sistema, seus atributos, operações e relacionamentos, e serve de base direta para a modelagem do banco de dados e para a divisão dos módulos da API. O diagrama de componentes e implantação, por sua vez, mostra como essas responsabilidades são agrupadas em unidades executáveis e como elas se comunicam em tempo de execução. A equipe considerou esses dois diagramas suficientes para descrever o sistema nesta fase, evitando artefatos que repetiriam informação já registrada nos requisitos.

### Diagrama de Classes

A Figura 2 apresenta o diagrama de classes do UniCarona, elaborado a partir dos requisitos funcionais da Seção 4. As classes estão organizadas em cinco pacotes, correspondentes aos domínios da aplicação: Gestão de Usuários, Gestão de Caronas, Pagamentos, Avaliações e Notificações.

![Diagrama de classes](diagrams/classes.png "Diagrama de classes")

**Figura 2: Diagrama de classes. Fonte: o próprio autor.**

#### Descrição do diagrama

**Gestão de Usuários.** `Aluno` reúne os dados da conta única (nome, e-mail acadêmico, universidade, senha, telefone, CPF, foto e status) e as operações de cadastro, validação do e-mail acadêmico, login, logout e exclusão de conta. A validação do e-mail acadêmico (RF003) aceita apenas endereços cujo domínio termina em `.edu.br`. Não há subclasses para passageiro e motorista: o mesmo aluno atua nos dois papéis a partir de uma única conta (RF001), e o papel é definido pela relação com cada carona, como `motorista` do anúncio que publicou ou como `passageiro` por meio de `SolicitacaoCarona`. Oferecer caronas é uma opção da própria conta, guardada em `ofereceCaronas` e trocada pelo aluno no perfil entre as perspectivas de motorista e passageiro (`ativarOfertaDeCaronas()` e `desativarOfertaDeCaronas()`). Para publicar um anúncio, `podeOferecerCarona()` exige a opção ligada e uma `CarteiraRecebimento` configurada (RF010 e RF011). `Veiculo` é ligado a `Aluno` por composição, já que um veículo só existe no sistema vinculado ao seu proprietário, e `Dashboard` responde pelos indicadores de uso de cada aluno (RF037 e RF038). `Dispositivo` representa cada token FCM vinculado à conta; um aluno pode ter vários dispositivos e a exclusão da conta remove todos os vínculos.

**Gestão de Caronas.** `Carona` é a entidade central do domínio e concentra os dados do anúncio (data de partida, vagas, status e datas de início e fim da corrida) e as operações de publicação, edição, cancelamento, busca e controle da corrida (RF011 a RF014, RF030 e RF031). `SolicitacaoCarona` é uma classe de associação entre `Aluno`, no papel de passageiro, e `Carona` e registra o pedido de vaga com sua data de resposta e status, cobrindo o fluxo de solicitação, aprovação, rejeição e cancelamento (RF016 a RF021). `Endereco` participa duas vezes da associação com `Carona`, nos papéis de origem e destino, e `Localizacao` registra as posições do motorista durante a corrida, permitindo o acompanhamento em tempo real (RF032).

**Pagamentos.** `CarteiraRecebimento` representa a subconta do motorista no gateway de pagamento, exigida antes da publicação de qualquer carona (RF010). Cada aluno tem no máximo uma carteira. `Pagamento` está associado à solicitação aprovada e concentra a geração e a expiração do QR code PIX (RF022 e RF023), enquanto `Estorno` trata das devoluções decorrentes de cancelamento (RF026).

**Avaliações.** `Avaliacao` associa-se duas vezes a `Aluno`, nos papéis de avaliador e avaliado, e está vinculada à carona realizada, o que registra a avaliação mútua entre motorista e passageiro após a corrida (RF033 e RF034).

**Notificações.** `Notificacao` é criada a partir de eventos originados em `SolicitacaoCarona`, `Carona` e `Pagamento`, relação representada no diagrama por dependências. Essa separação mantém o disparo das notificações desacoplado das regras de negócio que as originam (RF025 e RF027 a RF029).

As enumerações do diagrama (`StatusConta`, `StatusCarona`, `StatusSolicitacao`, `StatusCarteira`, `StatusPagamento`, `StatusEstorno`, `TipoAvaliacao`, `TipoNotificacao` e `StatusNotificacao`) explicitam os estados e tipos previstos para cada entidade, deixando no próprio modelo os valores que as regras de negócio podem assumir.

### Diagrama de componentes e implantação

A Figura 3 apresenta o diagrama de componentes e implantação da UniCarona. Desenhado na Sprint 2, ele foi conferido com a implementação final: a API única com os módulos de domínio, o canal de tempo real do Supabase, o banco PostgreSQL, os serviços externos consumidos por REST e as três filas AMQP (`unicarona.payments`, `unicarona.notifications` e `unicarona.rides`) consumidas pelo worker de eventos. O diagrama separa o worker para mostrar sua responsabilidade, mas na implantação ele roda no mesmo processo da API, em um único serviço do Render, o que cabe no plano gratuito; as filas ficam no CloudAMQP, fora desse processo, e por isso os eventos não se perdem se a API reiniciar. O Firebase Cloud Messaging, que entrega as notificações push, aparece na Figura 1. Os indicadores de uso (RF037 e RF038) ficam em um módulo próprio de métricas, que no diagrama faz parte de Usuários.

![Diagrama de componentes e implantação](diagrams/components.png "Diagrama de componentes e implantação")

**Figura 3: Diagrama de Componentes e Implantação. Fonte: o próprio autor.**

#### Estilos e padrões arquiteturais utilizados

- **Cliente-servidor**, com clientes web e mobile consumindo o back-end por HTTP.
- **Arquitetura em camadas**, separando clientes, back-end, mensageria e persistência.
- **Monolito modular**, com uma única API dividida em módulos por domínio funcional, o que permite evoluir para serviços independentes mais adiante sem reescrever os clientes.
- **Publish/subscribe (mensageria assíncrona)**, via filas AMQP para operações que não precisam de resposta imediata.
- **Event-driven**, com um worker consumindo eventos das filas e disparando efeitos colaterais (notificações, confirmações de pagamento, atualizações de carona).

#### Componentes da arquitetura

**Clientes**

- **Cliente Web**: aplicação web (Nuxt/TypeScript) que consome a API por HTTP.
- **Cliente Mobile**: aplicação Android (React Native/Expo). Além das chamadas HTTP, mantém uma conexão aberta com o canal de tempo real enquanto acompanha uma corrida em andamento.

**WebSocket**

- **Canal de tempo real**: mantém conexão persistente com os clientes mobile inscritos em uma corrida e transmite a localização do motorista. As mudanças de estado da viagem (início e fim) chegam aos passageiros por notificação push. O módulo de Trajeto publica a atualização no canal, que a entrega apenas a quem está conectado no momento, sem armazenamento nem reprocessamento posterior. Por isso o canal de tempo real não substitui a mensageria, e vice-versa: o WebSocket resolve a entrega imediata na tela do usuário, enquanto as filas garantem o processamento confiável de eventos internos, que não pode se perder.

**Backend (API)**

Os módulos abaixo compõem a API única do back-end, cada um responsável por um domínio da aplicação:

- **Usuários**: cadastro, login, logout, edição e exclusão de conta, validação do e-mail institucional, permissões do dispositivo e dashboards de perfil.
- **Caronas**: criação, edição, cancelamento e busca de anúncios de carona, aplicação do preço fixo da carona, controle e liberação automática de vagas, histórico de viagens e cancelamento automático por ausência do motorista.
- **Solicitações**: solicitação, aprovação, rejeição e cancelamento de participação em uma carona, além da consulta de perfil entre motorista e passageiro.
- **Trajeto em tempo real**: início e fim da corrida e publicação da localização do motorista no canal de tempo real.
- **Avaliações**: avaliação mútua entre motorista e passageiro após a corrida.
- **Notificações**: montagem e envio das notificações push disparadas pelos eventos do sistema.
- **Pagamentos**: carteira de recebimento do motorista, geração e expiração do QR code PIX, confirmação de pagamento e estorno.

**Mensageria**

- **Fila de pagamentos, fila de notificações e fila de caronas**: filas AMQP que desacoplam o processamento assíncrono das requisições síncronas dos usuários.
- **Worker de eventos**: consome as filas e executa os processamentos assíncronos (envio de push, confirmação de pagamento junto ao gateway, liberação automática de vagas e cancelamentos por expiração). O fluxo é bidirecional: os módulos publicam eventos nas filas e o worker, após processá-los, chama de volta os módulos de Caronas, Notificações e Pagamentos para aplicar o resultado (liberação de vaga, disparo da notificação, baixa ou estorno do pagamento).

**Banco de dados**

- **Banco de dados**: base relacional única (PostgreSQL), acessada pela API via TCP/IP, com os dados de usuários, caronas, solicitações, avaliações, notificações e pagamentos.

**Serviços externos**

- **Serviço de pagamento**: gateway de pagamento consumido por REST pelo módulo de Pagamentos, responsável pelo processamento PIX e pelas subcontas dos motoristas.
- **Serviço de mapa**: API de geocodificação e autocomplete de endereços, consumida por REST pelo módulo de Caronas na criação e na busca de anúncios, e de rotas de carro, consumida pelo módulo de Trajeto para mostrar o caminho até o embarque e até o destino. O desenho do mapa no aplicativo usa a biblioteca MapLibre com os mapas gratuitos do OpenFreeMap, sem chave.

#### Rastreabilidade entre módulos e requisitos funcionais

Para manter a legibilidade do diagrama, os identificadores de requisito não foram exibidos dentro dos componentes. A cobertura dos 41 requisitos funcionais pelos módulos da API é a seguinte:

| **Módulo**            | **Requisitos funcionais atendidos**       |
| --------------------- | ----------------------------------------- |
| Usuários              | RF001 a RF009, RF037, RF038               |
| Caronas               | RF011 a RF014, RF024, RF035, RF036, RF039 |
| Solicitações          | RF015 a RF021                             |
| Trajeto em tempo real | RF030 a RF032                             |
| Avaliações            | RF033, RF034                              |
| Notificações          | RF025, RF027 a RF029, RF040, RF041        |
| Pagamentos            | RF010, RF022, RF023, RF026                |

#### Componentes reutilizados, adquiridos e desenvolvidos

| **Categoria**                                            | **Componentes**                                                                                                                                                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reutilizados (soluções prontas de terceiros/open source) | Navegador web, SGBD PostgreSQL (Supabase), broker RabbitMQ (CloudAMQP), canal WebSocket (Supabase Realtime), Firebase Cloud Messaging, framework NestJS, biblioteca de mapa MapLibre e mapas do OpenFreeMap |
| Adquiridos (serviços externos proprietários)             | Gateway de pagamento PIX (Asaas, em sandbox) e API de mapas/geocodificação (LocationIQ), ambos em planos gratuitos ou de teste                                                                              |
| Desenvolvidos pela equipe                                | Clientes web e mobile, API com os módulos de Usuários, Caronas, Solicitações, Trajeto em tempo real, Avaliações, Notificações e Pagamentos, e o Worker de eventos                                           |

## 5.3. Modelo de dados

A Figura 4 apresenta o recorte do modelo de dados implementado no PostgreSQL que cobre contas, autenticação, dispositivos, carteiras, caronas e solicitações: `users`, `sessions`, `user_devices`, `wallets`, `rides` e `ride_requests`. `users` guarda a conta única do aluno; `sessions`, as sessões de autenticação web e mobile e os hashes dos tokens de renovação; e `user_devices`, os tokens FCM dos aparelhos Android. `wallets` guarda a carteira de recebimento do motorista no Asaas, `rides` guarda as caronas publicadas e `ride_requests` guarda as solicitações de vaga dos passageiros. Os nomes físicos das tabelas e colunas seguem as definições Drizzle e as migrations da API.

`payments` guarda a cobrança PIX de cada solicitação aprovada, com o prazo de 15 minutos e o estado do estorno. `ratings` guarda as avaliações de 1 a 5 trocadas entre motorista e passageiro depois da corrida, com comentário opcional e no máximo uma avaliação de cada pessoa para cada outra na mesma carona. `notification_outbox` guarda as notificações push a enviar, com o tipo, as tentativas e os aparelhos que já receberam. `ride_locations` guarda as posições do motorista durante a corrida, usadas no trajeto ao vivo. Essas quatro tabelas já existem no banco, mas ficam fora do recorte de seis tabelas da Figura 4 definido para esta figura.

![Modelo de dados de contas, sessões, dispositivos, carteiras, caronas e solicitações](diagrams/er.svg "Modelo de dados implementado")

**Figura 4: Modelo de dados implementado. Fonte: o próprio autor.**

Cada usuário pode ter zero ou várias sessões e dispositivos e zero ou uma carteira, pois `wallets.user_id` é único. Como motorista, pode publicar zero ou várias caronas, vinculadas por `rides.driver_id`; como passageiro, pode fazer zero ou várias solicitações, vinculadas por `ride_requests.passenger_id`. Cada solicitação pertence a uma única carona por `ride_requests.ride_id`, e cada carona pode receber zero ou várias solicitações. Todas as tabelas têm `id` como chave primária UUID. As seis chaves estrangeiras são obrigatórias e usam exclusão em cascata: excluir um usuário remove suas sessões, dispositivos, carteira, caronas e solicitações; excluir uma carona remove suas solicitações.

`users.email`, `users.cpf`, `user_devices.fcm_token` e `wallets.user_id` têm restrição de unicidade; `users.cpf` aceita nulo. `sessions.user_id` e `user_devices.user_id` têm índices B-tree. O token FCM é transferido quando o mesmo aparelho passa a outra conta, sem criar uma segunda linha, e `user_devices.last_seen_at` registra a última sincronização. A restrição de `user_devices.platform` permite somente `android`.

Em `rides`, os índices B-tree compostos abrangem `(driver_id, departure_at)` e `(status, departure_at)`. Origem e destino usam o tipo PostGIS `geography(Point,4326)`, cada um com índice GiST. As restrições `CHECK` limitam `seats` a 1 a 4, validam o formato de `vehicle_plate` e exigem `fare_cents > 0` e `fee_cents >= 0`, com valores em centavos. O enum `ride_status` admite `published`, `in_progress`, `completed`, `cancelled` e `cancelled_no_show`, com padrão `published`; `tracking_token`, `started_at` e `completed_at` apoiam o acompanhamento e o registro da execução da carona.

Em `ride_requests`, os índices B-tree compostos abrangem `(ride_id, status)` e `(passenger_id, created_at)`. O índice único parcial `ride_requests_ride_passenger_active_unique` impede mais de uma solicitação do mesmo passageiro na mesma carona quando o estado é `pending` ou `approved`, preservando o histórico dos demais estados. O enum `ride_request_status` admite `pending`, `approved`, `rejected`, `cancelled` e `expired`, com padrão `pending`; `expired` identifica a solicitação cujo pagamento não foi confirmado no prazo. Os enums `account_status` e `client_type` e a nulabilidade das colunas também estão indicados na figura. As seis tabelas têm segurança por linha (RLS) ativada; a API usa a credencial de serviço e autentica as operações por sessão e JWT.

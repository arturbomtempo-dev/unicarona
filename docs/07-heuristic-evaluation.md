<a name="heuristic-evaluation"></a>

# 7. Avaliação Heurística

**Aplicação:** UniCarona

---

## 1. Introdução

### Objetivo da análise

Analisar a usabilidade do protótipo do UniCarona, plataforma de caronas universitárias voltada para estudantes com vínculo institucional.

A avaliação considera as interfaces Web e Mobile da aplicação, contemplando as perspectivas de passageiro e motorista. O objetivo é identificar possíveis problemas de usabilidade com base nas 10 heurísticas de Nielsen, classificando os problemas encontrados por severidade e propondo melhorias.

Esta documentação também considera as novas análises realizadas após alterações nas interfaces do protótipo, verificando quais problemas identificados anteriormente foram corrigidos e quais ainda permanecem.

### Cenário da análise

A análise foi realizada considerando os principais fluxos disponíveis no protótipo navegável do UniCarona.

Na perspectiva de passageiro, foram analisadas funcionalidades como autenticação, busca de caronas, solicitação de vaga, pagamento, acompanhamento de viagens, avaliações, histórico, resumo de utilização, notificações e perfil.

Na perspectiva de motorista, foram analisadas funcionalidades como publicação e gerenciamento de caronas, solicitações de passageiros, carteira digital, recebimentos, avaliações, histórico e gerenciamento do perfil.

Também foram consideradas as versões Web e Mobile disponíveis no protótipo e as capturas de tela armazenadas no repositório.

### Metodologia do estudo

A avaliação foi realizada por meio da navegação pelo protótipo e da análise das capturas de tela armazenadas em `docs/images/wireframes`.

Após alterações realizadas nas interfaces, foi feita uma nova revisão dos achados anteriores. Problemas que não estavam mais presentes nas novas telas foram retirados da lista de problemas ativos e registrados posteriormente como problemas corrigidos.

Uma terceira revisão foi feita após novas alterações, verificando os problemas encontrados na segunda reavaliação. Todos eles foram corrigidos e estão registrados na seção 4.6.

Cada problema foi relacionado a uma ou mais heurísticas de Nielsen e classificado de acordo com sua severidade.

Foram consideradas as seguintes classificações:

- **Catastrófico:** impede ou compromete fortemente a realização da atividade.
- **Grande:** causa dificuldade significativa ao usuário e deve ser corrigido.
- **Pequeno:** causa alguma confusão ou dificuldade, mas não impede a utilização.
- **Cosmético:** problema principalmente visual ou de baixa influência na realização da tarefa.

### Heurísticas

Foram utilizadas na avaliação as seguintes heurísticas:

1. Visibilidade do estado do sistema
2. Correspondência entre o sistema e o mundo real
3. Controle e liberdade do usuário
4. Consistência e padronização
5. Prevenção de erros
6. Reconhecimento em vez de memorização
7. Flexibilidade e eficiência de uso
8. Projeto estético e minimalista
9. Apoio ao reconhecimento, diagnóstico e recuperação de erros
10. Ajuda e documentação

---

## 2. Avaliador

1. Sthel Torres

---

## 3. Principais Problemas

### Situação após a segunda reavaliação

Na segunda reavaliação do protótipo foram identificados cinco problemas de usabilidade. Após novas alterações nas interfaces, todos eles foram corrigidos e, por isso, não há problemas ativos no momento. Os detalhes de cada correção estão registrados na [seção 4.6](#46-problemas-da-segunda-reavaliacao-corrigidos).

| #      | Problema / Título                                                   | Severidade | Heurísticas Violadas | Situação  |        Acesso Rápido        |
| ------ | ------------------------------------------------------------------- | ---------- | -------------------- | :-------: | :-------------------------: |
| **01** | Publicação de carona disponível sem carteira digital criada         | Grande     | 5                    | Corrigido | [Ver Detalhes](#problem-01) |
| **02** | Ação de concluir viagem disponível enquanto a carona aguarda início | Grande     | 1, 5                 | Corrigido | [Ver Detalhes](#problem-02) |
| **03** | Informações de origem e destino truncadas em telas Mobile           | Pequeno    | 6, 8                 | Corrigido | [Ver Detalhes](#problem-03) |
| **04** | Ausência de recuperação de senha na tela de login                   | Grande     | 3, 9, 10             | Corrigido | [Ver Detalhes](#problem-04) |
| **05** | Estado da carona pouco orientado à ação na busca do passageiro      | Pequeno    | 1, 2                 | Corrigido | [Ver Detalhes](#problem-05) |

---

## 4. Problemas Corrigidos após a Reavaliação

Após a primeira avaliação heurística, foram realizadas alterações nas interfaces do UniCarona. A nova análise identificou que alguns dos problemas registrados anteriormente foram corrigidos ou tiveram sua interface significativamente aprimorada.

### 4.1 Estados mais específicos das solicitações e caronas

Anteriormente, diferentes situações utilizavam de forma recorrente o estado genérico "Pendente".

Nas telas atualizadas, foram encontrados estados mais específicos, como:

- "Aguardando início";
- "Aguardando pagamento";
- "Aprovada";
- "Aguardando resposta do motorista".

Essa alteração melhora a visibilidade do estado do sistema e facilita a compreensão do fluxo pelo usuário.

#### Evidência

![Estados das solicitações](images/wireframes/06-search-and-request/mobile-request-center-approved-light.png)

![Solicitação aguardando pagamento](images/wireframes/06-search-and-request/mobile-request-awaiting-payment.png)

---

### 4.2 Explicação do cálculo da economia estimada

Na primeira análise, o resumo da passageira apresentava o valor de economia estimada sem explicar como o cálculo era realizado.

A interface atual passou a apresentar a opção "Como calculamos isso?", exibindo uma explicação sobre a estimativa utilizada.

#### Evidência

![Explicação da economia estimada](images/wireframes/05-dashboards/mobile-summary-passenger-info-light.png)

---

### 4.3 Recebimentos removidos da perspectiva da passageira

Anteriormente, a configuração de recebimentos via PIX aparecia também no perfil da passageira, apesar de ser uma funcionalidade relacionada à atuação como motorista.

Na interface atual, a configuração de recebimentos não aparece mais no perfil da passageira e foi substituída, na perspectiva do motorista, pela opção "Carteira digital".

#### Evidências

![Perfil da passageira atualizado](images/wireframes/04-profiles/mobile-profile-passenger-light.png)

![Perfil do motorista com carteira digital](images/wireframes/04-profiles/mobile-profile-driver-light.png)

---

### 4.4 Ações de editar e cancelar carona mais claras

Na primeira versão, algumas ações relacionadas ao gerenciamento da carona utilizavam apenas ícones.

Na interface atual, as ações aparecem acompanhadas de textos como:

- "Editar";
- "Cancelar";
- "Iniciar viagem";
- "Concluir viagem".

A alteração reduz a necessidade de o usuário interpretar o significado de cada ícone.

#### Evidência

![Ações da carona com rótulos](images/wireframes/03-ride/mobile-offer-ride.png)

---

### 4.5 Melhoria nas validações do cadastro

O fluxo de cadastro recebeu novas representações de validação, incluindo indicação de e-mail acadêmico válido e feedback quando as senhas não coincidem.

Isso torna o formulário mais claro e fornece feedback mais próximo do campo relacionado ao problema.

#### Evidências

![E-mail acadêmico verificado](images/wireframes/01-authentication/web-signup-email-verified-light.png)

![Validação de senhas diferentes](images/wireframes/01-authentication/web-signup-passwords-mismatch-light.png)

---

### 4.6 Problemas da segunda reavaliação corrigidos

Os problemas abaixo foram identificados na segunda reavaliação e corrigidos nas versões mais recentes das telas.

<a id="problem-01"></a>

#### Problema 01 - Publicação de carona disponível sem carteira digital criada

| Campo                        | Detalhes                                                                                                                                                                                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avaliador**                | Sthel Torres                                                                                                                                                                                                                                                               |
| **Atividade**                | Publicação de uma carona como motorista                                                                                                                                                                                                                                    |
| **Problema identificado**    | A tela informava que o motorista precisava criar uma carteira digital e ter os documentos verificados antes de publicar caronas, mas o formulário continuava disponível e o botão "Publicar carona" permanecia habilitado.                                                 |
| **Heurística(s) violada(s)** | 5. Prevenção de erros                                                                                                                                                                                                                                                      |
| **Severidade**               | Grande                                                                                                                                                                                                                                                                     |
| **Local**                    | Tela "Oferecer carona" sem carteira digital - Mobile                                                                                                                                                                                                                       |
| **Correção realizada**       | Enquanto a carteira não está criada, os campos do formulário aparecem desabilitados e o botão "Publicar carona" foi substituído pela ação "Criar carteira". Abaixo do botão, a interface informa que a publicação de caronas será liberada após a verificação da carteira. |

##### Evidência da correção

![Oferecer carona sem carteira digital](images/wireframes/03-ride/mobile-offer-ride-empty.png)

[⬆ Voltar ao Sumário](#3-principais-problemas)

---

<a id="problem-02"></a>

#### Problema 02 - Ação de concluir viagem disponível enquanto a carona aguarda início

| Campo                        | Detalhes                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avaliador**                | Sthel Torres                                                                                                                                                                                                                                                                                                                                                          |
| **Atividade**                | Gerenciamento de uma carona publicada                                                                                                                                                                                                                                                                                                                                 |
| **Problema identificado**    | Uma carona com o estado "Aguardando início" exibia, ao mesmo tempo, a ação "Concluir viagem", misturando ações de etapas diferentes do fluxo.                                                                                                                                                                                                                         |
| **Heurística(s) violada(s)** | 1. Visibilidade do estado do sistema<br>5. Prevenção de erros                                                                                                                                                                                                                                                                                                         |
| **Severidade**               | Grande                                                                                                                                                                                                                                                                                                                                                                |
| **Local**                    | Tela "Oferecer carona" - caronas publicadas - Mobile                                                                                                                                                                                                                                                                                                                  |
| **Correção realizada**       | As ações agora acompanham o estado da carona. Em "Aguardando início", são exibidas apenas as ações "Iniciar viagem", "Editar" e "Cancelar". Em "Em andamento", aparece somente "Concluir viagem", com a orientação "Viagem em andamento. Conclua ao chegar ao destino". Após a conclusão, o card passa para o estado "Concluída" e exibe uma mensagem de confirmação. |

##### Evidências da correção

![Carona aguardando início](images/wireframes/03-ride/mobile-offer-ride.png)

![Carona em andamento](images/wireframes/03-ride/mobile-offer-ride-in-progress-light.png)

![Carona concluída](images/wireframes/03-ride/mobile-trip-completed.png)

[⬆ Voltar ao Sumário](#3-principais-problemas)

---

<a id="problem-03"></a>

#### Problema 03 - Informações de origem e destino truncadas em telas Mobile

| Campo                        | Detalhes                                                                                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avaliador**                | Sthel Torres                                                                                                                                                                                                                                              |
| **Atividade**                | Busca e identificação de uma carona                                                                                                                                                                                                                       |
| **Problema identificado**    | Em algumas telas Mobile, origem e destino eram cortados por falta de espaço, tanto no campo de busca quanto nos cards de trajeto.                                                                                                                         |
| **Heurística(s) violada(s)** | 6. Reconhecimento em vez de memorização<br>8. Projeto estético e minimalista                                                                                                                                                                              |
| **Severidade**               | Pequeno                                                                                                                                                                                                                                                   |
| **Local**                    | Busca de caronas e cards de trajetos - Mobile                                                                                                                                                                                                             |
| **Correção realizada**       | Os campos de origem e destino passaram a quebrar o texto em mais de uma linha, exibindo o endereço completo, como "PUC Minas - Campus Coração Eucarístico". Nos cards, origem e destino são apresentados em linhas separadas e identificados por rótulos. |

##### Evidências da correção

![Busca de carona com destino completo](images/wireframes/06-search-and-request/mobile-search-rides.png)

![Página inicial com rotas completas](images/wireframes/05-dashboards/mobile-home-passenger.png)

[⬆ Voltar ao Sumário](#3-principais-problemas)

---

<a id="problem-04"></a>

#### Problema 04 - Ausência de recuperação de senha na tela de login

| Campo                        | Detalhes                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avaliador**                | Sthel Torres                                                                                                                                                                                                                                                                                                                                                           |
| **Atividade**                | Acesso à conta                                                                                                                                                                                                                                                                                                                                                         |
| **Problema identificado**    | A tela de login não apresentava uma opção de recuperação de senha, deixando o usuário sem uma forma de recuperar o acesso à conta.                                                                                                                                                                                                                                     |
| **Heurística(s) violada(s)** | 3. Controle e liberdade do usuário<br>9. Apoio ao reconhecimento, diagnóstico e recuperação de erros<br>10. Ajuda e documentação                                                                                                                                                                                                                                       |
| **Severidade**               | Grande                                                                                                                                                                                                                                                                                                                                                                 |
| **Local**                    | Tela de login - Mobile e Web                                                                                                                                                                                                                                                                                                                                           |
| **Correção realizada**       | Foi adicionada a opção "Esqueci minha senha" ao lado do campo de senha, nas versões Mobile e Web. Ela abre um fluxo em que o usuário informa o e-mail acadêmico e recebe um link de recuperação. A tela de confirmação informa o e-mail de destino e a validade do link, orienta a verificar a caixa de spam e oferece as ações "Voltar ao login" e "Reenviar e-mail". |

##### Evidências da correção

![Tela de login Mobile](images/wireframes/01-authentication/mobile-login.png)

![Tela de login Web](images/wireframes/01-authentication/web-login.png)

![Recuperar senha](images/wireframes/01-authentication/mobile-recover-password.png)

![E-mail de recuperação enviado](images/wireframes/01-authentication/mobile-recover-password-sent.png)

[⬆ Voltar ao Sumário](#3-principais-problemas)

---

<a id="problem-05"></a>

#### Problema 05 - Estado da carona pouco orientado à ação na busca do passageiro

| Campo                        | Detalhes                                                                                                                                                                                                                |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Avaliador**                | Sthel Torres                                                                                                                                                                                                            |
| **Atividade**                | Consulta de caronas disponíveis como passageiro                                                                                                                                                                         |
| **Problema identificado**    | Na área "Disponíveis perto de você", as caronas apareciam com o estado "Aguardando início", que não deixava claro para o passageiro se a carona podia receber solicitações.                                             |
| **Heurística(s) violada(s)** | 1. Visibilidade do estado do sistema<br>2. Correspondência entre o sistema e o mundo real                                                                                                                               |
| **Severidade**               | Pequeno                                                                                                                                                                                                                 |
| **Local**                    | Tela "Buscar carona" e página inicial - Mobile                                                                                                                                                                          |
| **Correção realizada**       | Na perspectiva do passageiro, as caronas agora exibem o estado "Aceitando pedidos", junto com a quantidade de vagas disponíveis. O estado operacional "Aguardando início" permanece apenas na perspectiva do motorista. |

##### Evidências da correção

![Caronas aceitando pedidos na busca](images/wireframes/06-search-and-request/mobile-search-rides.png)

![Caronas aceitando pedidos na página inicial](images/wireframes/05-dashboards/mobile-home-passenger.png)

[⬆ Voltar ao Sumário](#3-principais-problemas)

---

## 5. Novas Funcionalidades Observadas

Durante a reavaliação também foram identificadas novas interfaces adicionadas ao protótipo.

### 5.1 Carteira digital

Foi adicionado um fluxo específico para criação e verificação da carteira digital do motorista.

O processo é dividido em etapas:

1. Criar carteira;
2. Enviar documentos;
3. Aguardar análise;
4. Carteira verificada.

#### Evidências

![Criação da carteira - etapa 1](images/wireframes/10-payments/mobile-create-wallet-step1-light.png)

![Envio de documentos](images/wireframes/10-payments/mobile-create-wallet-step2-light.png)

![Carteira verificada](images/wireframes/10-payments/mobile-create-wallet-step4-light.png)

Também existe feedback específico quando a verificação é recusada, apresentando o motivo e a ação "Reenviar documentos".

![Verificação recusada](images/wireframes/10-payments/web-create-wallet-step3-declined.png)

Esse fluxo atende positivamente às heurísticas de visibilidade do estado do sistema e apoio ao reconhecimento, diagnóstico e recuperação de erros.

### 5.2 Recuperação de senha

Foi adicionado um fluxo específico de recuperação de senha a partir da tela de login.

O usuário pode informar o e-mail acadêmico cadastrado e receber um link de redefinição.

#### Evidências

![Recuperar senha](images/wireframes/01-authentication/mobile-recover-password.png)

![E-mail de recuperação enviado](images/wireframes/01-authentication/mobile-recover-password-sent.png)

### 5.3 Permissões de localização e notificações

Também foram adicionadas telas próprias para solicitar permissões relacionadas à localização e às notificações.

Essas telas explicam ao usuário a finalidade das permissões antes de solicitá-las.

#### Evidências

![Permissão de localização](images/wireframes/01-authentication/mobile-allow-location-light.png)

![Permissão de notificações](images/wireframes/01-authentication/mobile-allow-notification-light.png)

---

## 6. Pontos Positivos Identificados

Além dos problemas encontrados anteriormente, a avaliação identificou aspectos positivos de usabilidade no protótipo atual.

### Visibilidade do estado do sistema

As telas apresentam estados específicos para solicitações, pagamentos, caronas e verificação da carteira.

No fluxo das caronas, as ações também acompanham o estado da viagem, deixando claro quando ela está aguardando início, em andamento ou concluída.

### Prevenção e recuperação de erros

A aplicação apresenta mensagens específicas em situações de erro, como a recusa de documentos durante a criação da carteira.

Nesse caso, a interface informa o motivo da recusa e oferece diretamente a opção de reenviar os documentos.

Também há validações no cadastro, como indicação de senhas que não coincidem.

### Consistência e padronização

As interfaces Web e Mobile mantêm uma identidade visual semelhante, utilizando os mesmos padrões de cores, tipografia, botões, cards e ícones.

Também foram desenvolvidas versões claras e escuras das principais interfaces.

### Controle e liberdade do usuário

Os principais modais possuem opções para fechamento ou cancelamento quando aplicável.

A aplicação utiliza confirmações antes de ações importantes, como cancelamento de caronas e exclusão de conta.

### Ajuda e documentação

A aplicação possui uma Central de Ajuda com informações sobre pagamento, avaliações, cancelamento, recebimentos e funcionamento das caronas.

![Central de ajuda](images/wireframes/11-general/mobile-help-center-light.png)

### Reconhecimento em vez de memorização

A navegação Mobile mantém os módulos principais disponíveis na barra inferior e utiliza rótulos acompanhados de ícones, facilitando o reconhecimento das funcionalidades.

---

## 7. Conclusão

A nova reavaliação do protótipo mostrou que as recomendações identificadas nas avaliações anteriores foram incorporadas às interfaces.

Os cinco problemas registrados na segunda reavaliação foram corrigidos. A publicação de caronas agora depende da criação e verificação da carteira digital; as ações disponíveis acompanham corretamente o estado da viagem; os textos de origem e destino passaram a ser apresentados de forma completa; foi adicionado um fluxo de recuperação de senha; e as caronas disponíveis para passageiros passaram a utilizar o estado "Aceitando pedidos".

Também foram adicionadas novas interfaces relacionadas à carteira digital, recuperação de senha e solicitação de permissões de localização e notificações.

De maneira geral, a versão atual apresenta uma evolução significativa em relação às versões analisadas anteriormente. As interfaces mantêm consistência entre Web e Mobile, oferecem feedbacks mais claros e apresentam mecanismos de prevenção e recuperação de erros ao longo dos principais fluxos.

Nesta revisão, não foram identificados novos problemas de usabilidade suficientemente sustentados pelas telas atuais para serem registrados como novos achados.

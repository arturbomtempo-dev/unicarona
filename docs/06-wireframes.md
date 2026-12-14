<a name="wireframes"></a>

# 6. Wireframes

[Protótipo navegável](https://carona-uni-amiga.lovable.app) desenvolvido no Lovable e revisado depois das avaliações heurísticas da seção 7. As capturas mobile abaixo mostram as telas principais de cada fluxo; todas, inclusive as do modo escuro, estão em `images/wireframes/`. As capturas web mostram as telas construídas depois da curadoria das telas, em 1280 px e no tema claro, e estão em `images/screenshots/web/`, com as mesmas pastas por fluxo. As diferenças em relação ao protótipo estão na seção 6.13.

## 6.1. Design System

Paleta de cores nos modos claro e escuro, tipografia, cores de texto, tamanhos e medidas padrão usados em todas as telas. Os mesmos valores estão hoje em `Codigo/design-system/tokens.json`, a fonte única de cores e medidas do web e do mobile.

<img src="images/wireframes/00-design-system/design-system.png" alt="Design system" width="480" />

**Figura 5 – Design system do protótipo. Fonte: o próprio autor.**

## 6.2. Fluxo de autenticação (web e mobile)

Cadastro (RF001), login (RF002), validação do domínio institucional `.edu.br` (RF003), recuperação de senha e os pedidos de permissão de localização e notificações do aplicativo (RF007 e RF008).

<img src="images/screenshots/web/01-authentication/web-login-light.png" alt="Login (web)" width="720" />

<img src="images/screenshots/web/01-authentication/web-signup-user-light.png" alt="Cadastro (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/01-authentication/mobile-login.png" alt="Login" width="220" /><br />Login</td><td align="center"><img src="images/wireframes/01-authentication/mobile-signup-user-light.png" alt="Cadastro" width="220" /><br />Cadastro</td><td align="center"><img src="images/wireframes/01-authentication/mobile-signup-email-verified-light.png" alt="E-mail institucional verificado" width="220" /><br />E-mail institucional verificado</td><td align="center"><img src="images/wireframes/01-authentication/mobile-allow-location-light.png" alt="Permissão de localização" width="220" /><br />Permissão de localização</td></tr></table>

**Figura 6 – Telas web e wireframes mobile do fluxo de autenticação. Fonte: o próprio autor.**

## 6.3. CRUD de usuário (web e mobile)

Logout (RF004), exclusão de conta (RF005), edição de perfil (RF006) e troca de senha.

<img src="images/screenshots/web/02-user/web-edit-profile-light.png" alt="Editar perfil (web)" width="720" />

<img src="images/screenshots/web/02-user/web-delete-account-light.png" alt="Excluir conta (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/02-user/mobile-edit-profile-light.png" alt="Editar perfil" width="220" /><br />Editar perfil</td><td align="center"><img src="images/wireframes/02-user/mobile-change-password-light.png" alt="Alterar senha" width="220" /><br />Alterar senha</td><td align="center"><img src="images/wireframes/02-user/mobile-sign-out-light.png" alt="Sair da conta" width="220" /><br />Sair da conta</td><td align="center"><img src="images/wireframes/02-user/mobile-delete-account-light.png" alt="Excluir conta" width="220" /><br />Excluir conta</td></tr></table>

**Figura 7 – Telas web e wireframes mobile do CRUD de usuário. Fonte: o próprio autor.**

## 6.4. CRUD de carona (web e mobile)

Criação (RF011), edição (RF012) e cancelamento (RF013) de anúncio de carona.

<img src="images/screenshots/web/03-ride/web-offer-ride-light.png" alt="Oferecer carona (web)" width="720" />

<img src="images/screenshots/web/03-ride/web-edit-ride-light.png" alt="Editar carona (web)" width="720" />

<img src="images/screenshots/web/03-ride/web-cancel-ride-light.png" alt="Cancelar carona (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/03-ride/mobile-offer-ride.png" alt="Oferecer carona" width="220" /><br />Oferecer carona</td><td align="center"><img src="images/wireframes/03-ride/mobile-edit-ride-light.png" alt="Editar carona" width="220" /><br />Editar carona</td><td align="center"><img src="images/wireframes/03-ride/mobile-cancel-ride.png" alt="Cancelar carona" width="220" /><br />Cancelar carona</td></tr></table>

**Figura 8 – Telas web e wireframes mobile do CRUD de carona. Fonte: o próprio autor.**

## 6.5. Visualização de perfil do motorista/passageiro (web e mobile)

Perfil do passageiro visto pelo motorista antes de aprovar a solicitação (RF017) e a tela "Meu perfil", com a nota média, as caronas concluídas e o selo de estudante verificado que os outros estudantes veem. Na busca, o nome, a nota e o carro do motorista aparecem no cartão de cada carona (RF015), como mostra a seção 6.7.

<img src="images/screenshots/web/04-profiles/web-profile-driver-light.png" alt="Meu perfil do motorista (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/04-profiles/mobile-view-passenger-light.png" alt="Perfil do passageiro" width="220" /><br />Perfil do passageiro</td><td align="center"><img src="images/wireframes/04-profiles/mobile-profile-driver.png" alt="Meu perfil" width="220" /><br />Meu perfil</td></tr></table>

**Figura 9 – Telas web e wireframes mobile da visualização de perfil. Fonte: o próprio autor.**

## 6.6. Dashboards de motorista e passageiro (web e mobile)

Dashboard do motorista (RF037) e do passageiro (RF038).

<img src="images/screenshots/web/05-dashboards/web-summary-driver-light.png" alt="Resumo do motorista (web)" width="720" />

<img src="images/screenshots/web/05-dashboards/web-summary-passenger-light.png" alt="Resumo do passageiro (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/05-dashboards/mobile-summary-driver-light.png" alt="Resumo do motorista" width="220" /><br />Resumo do motorista</td><td align="center"><img src="images/wireframes/05-dashboards/mobile-summary-passenger-light.png" alt="Resumo do passageiro" width="220" /><br />Resumo do passageiro</td></tr></table>

**Figura 10 – Telas web e wireframes mobile dos dashboards. Fonte: o próprio autor.**

## 6.7. Busca e solicitação de carona (apenas mobile)

Pesquisa de caronas (RF014), solicitação de vaga (RF016) e aprovação ou recusa pelo motorista (RF018 e RF019).

<table><tr><td align="center"><img src="images/wireframes/06-search-and-request/mobile-search-rides.png" alt="Buscar caronas" width="220" /><br />Buscar caronas</td><td align="center"><img src="images/wireframes/06-search-and-request/mobile-request-seat.png" alt="Solicitar vaga" width="220" /><br />Solicitar vaga</td><td align="center"><img src="images/wireframes/06-search-and-request/mobile-request-center-pending-light.png" alt="Pedidos recebidos" width="220" /><br />Pedidos recebidos</td><td align="center"><img src="images/wireframes/06-search-and-request/mobile-decline-request.png" alt="Recusar solicitação" width="220" /><br />Recusar solicitação</td></tr></table>

**Figura 11 – Wireframes da busca e da solicitação de carona. Fonte: o próprio autor.**

## 6.8. Detalhes da corrida com trajeto ao vivo (apenas mobile)

Acompanhamento da localização do motorista em tempo real (RF032) e conclusão da viagem (RF031).

<table><tr><td align="center"><img src="images/wireframes/07-live-trip/mobile-track-trip-light.png" alt="Acompanhar viagem" width="220" /><br />Acompanhar viagem</td><td align="center"><img src="images/wireframes/07-live-trip/mobile-trip-completed.png" alt="Viagem concluída" width="220" /><br />Viagem concluída</td></tr></table>

**Figura 12 – Wireframes do trajeto ao vivo. Fonte: o próprio autor.**

## 6.9. Avaliações (web e mobile)

Avaliação do motorista e do passageiro depois da corrida (RF033 e RF034). No web, só o motorista avalia os passageiros, em Minhas caronas; o passageiro avalia o motorista pelo aplicativo (RF033, plataforma mobile). Estas telas, assim como as das seções 6.10 a 6.12, não estavam no escopo original, mas fazem parte do protótipo.

<img src="images/screenshots/web/08-ratings/web-rate-passengers-light.png" alt="Minhas caronas com as avaliações pendentes (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/08-ratings/mobile-rate-driver-light.png" alt="Avaliar motorista" width="220" /><br />Avaliar motorista</td><td align="center"><img src="images/wireframes/08-ratings/mobile-rate-passenger-light.png" alt="Avaliar passageiro" width="220" /><br />Avaliar passageiro</td></tr></table>

**Figura 13 – Telas web e wireframes mobile das avaliações. Fonte: o próprio autor.**

## 6.10. Histórico de viagens (web e mobile)

Histórico de caronas do passageiro e do motorista e comprovante de cada viagem (RF035 e RF036).

<img src="images/screenshots/web/09-history/web-history-trips-light.png" alt="Histórico (web)" width="720" />

<img src="images/screenshots/web/09-history/web-receipt-trip-driver-light.png" alt="Comprovante (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/09-history/mobile-history-trips-light.png" alt="Histórico" width="220" /><br />Histórico</td><td align="center"><img src="images/wireframes/09-history/mobile-receipt-trip-passenger-light.png" alt="Comprovante" width="220" /><br />Comprovante</td></tr></table>

**Figura 14 – Telas web e wireframes mobile do histórico de viagens. Fonte: o próprio autor.**

## 6.11. Carteira e pagamento (web e mobile)

Criação da carteira de recebimento do motorista (RF010) e pagamento por PIX (RF022 e RF023).

<img src="images/screenshots/web/10-payments/web-wallet-digital-light.png" alt="Criar carteira (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/10-payments/mobile-create-wallet-step1-light.png" alt="Criar carteira" width="220" /><br />Criar carteira</td><td align="center"><img src="images/wireframes/10-payments/mobile-pay-pix.png" alt="Pagar com PIX" width="220" /><br />Pagar com PIX</td><td align="center"><img src="images/wireframes/10-payments/mobile-payment-pending.png" alt="Pagamento pendente" width="220" /><br />Pagamento pendente</td></tr></table>

**Figura 15 – Telas web e wireframes mobile da carteira e do pagamento. Fonte: o próprio autor.**

## 6.12. Telas gerais (web e mobile)

Tela inicial, notificações e central de ajuda.

<img src="images/screenshots/web/11-general/web-home-driver-light.png" alt="Início do motorista (web)" width="720" />

<img src="images/screenshots/web/11-general/web-home-passenger-light.png" alt="Início do passageiro (web)" width="720" />

<table><tr><td align="center"><img src="images/wireframes/11-general/mobile-home-light.png" alt="Início" width="220" /><br />Início</td><td align="center"><img src="images/wireframes/11-general/mobile-notifications-light.png" alt="Notificações" width="220" /><br />Notificações</td><td align="center"><img src="images/wireframes/11-general/mobile-help-center-light.png" alt="Central de ajuda" width="220" /><br />Central de ajuda</td></tr></table>

**Figura 16 – Telas web e wireframes mobile das telas gerais. Fonte: o próprio autor.**

## 6.13. Ajustes intencionais nas telas web

Na curadoria das telas web, cada tela de `Codigo/web/app/pages` foi comparada com os wireframes desta seção. As telas passaram a seguir a organização do aplicativo, que já estava em uso pelos estudantes, e as funções que dependem do celular (GPS, acompanhamento ao vivo e pagamento) ficaram só no aplicativo. As diferenças da Tabela 2 são intencionais e substituem o que os wireframes mostram.

**Tabela 2 – Diferenças intencionais entre os wireframes e as telas web. Fonte: o próprio autor.**

| Tela                           | Wireframe                                                                                     | Tela construída                                                                                                                                                                                                           | Motivo                                                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu                           | Passageiro: Início, Resumo e Perfil. Motorista: Início, Oferecer, Resumo e Perfil.            | Passageiro: Início, Resumo, Histórico e Perfil. Motorista: Início, Oferecer, Minhas caronas, Resumo, Histórico e Perfil. No celular, o menu inferior repete as abas do aplicativo.                                        | Mesma navegação do aplicativo. O histórico ganhou página própria em vez da janela "Todas as viagens".                                       |
| Início do motorista (6.6)      | Destaque roxo de boas-vindas, três indicadores e a lista "Suas caronas publicadas".           | Destaque roxo com a próxima carona, "Suas caronas" com as próximas saídas e "Seus números" (arrecadado no mês e passageiros transportados).                                                                               | O destaque passa a mostrar a próxima saída, como no aplicativo. A nota e o total de caronas ficam no Resumo e no Perfil.                    |
| Início do passageiro (6.6)     | Destaque de boas-vindas, três indicadores e o aviso de que a busca é exclusiva do aplicativo. | Destaque roxo com a próxima carona aprovada (trajeto, horário, motorista e situação), o pedido que aguarda resposta, o aviso de que buscar e pedir carona é pelo aplicativo e os atalhos para os comprovantes e o resumo. | Mesmo destaque do aplicativo. A busca e o pedido de vaga continuam só no aplicativo (6.7), como definem o RF014 e o RF016.                  |
| Oferecer carona (6.4)          | Formulário e lista de caronas publicadas na mesma tela, com "Concluir viagem".                | Só o formulário, com um aviso que leva a Minhas caronas. Ao publicar, o site abre Minhas caronas.                                                                                                                         | A lista aparecia repetida em duas páginas. Iniciar e concluir a corrida ficam no aplicativo, junto com o trajeto ao vivo (6.8).             |
| Minhas caronas                 | Não havia tela própria.                                                                       | Caronas publicadas em cartões de mesma altura (os cartões abrem os detalhes completos, com editar e cancelar) e, ao lado, as avaliações pendentes dos passageiros.                                                        | Separar publicar de acompanhar. A central de solicitações (aprovar e recusar pedidos) fica no aplicativo.                                   |
| Resumo (6.6)                   | Gráfico de arrecadação, gráfico por dia da semana e janela "Ver avaliações recebidas".        | Cartão de total, cartões de indicadores e as três últimas caronas concluídas, com a escolha entre motorista e passageiro.                                                                                                 | Mesmos indicadores do aplicativo, sem gráficos. As avaliações recebidas aparecem no comprovante de cada carona.                             |
| Histórico e comprovante (6.10) | Janela "Todas as viagens" dentro do Resumo e botão "Baixar comprovante".                      | Página `/historico` agrupada por mês, com o selo "Avaliada" ou "Avaliação pendente". O comprovante mostra as avaliações dadas e recebidas.                                                                                | Página própria funciona melhor no celular. Gerar arquivo de comprovante não fez parte do escopo.                                            |
| Avaliações (6.9)               | O passageiro avalia o motorista pelo web.                                                     | O motorista avalia os passageiros em Minhas caronas. O passageiro avalia o motorista só pelo aplicativo.                                                                                                                  | A avaliação do passageiro acontece logo depois do trajeto ao vivo, que é do aplicativo, por isso o RF033 passou a ser da plataforma mobile. |
| Perfil (6.5)                   | Cartão de identidade, contatos, carteira, aparência, perspectiva e ações da conta.            | Mesmo posicionamento, com o atalho "Meu resumo" no lugar do botão solto.                                                                                                                                                  | Ajuste de consistência visual com os outros cartões.                                                                                        |
| Carteira e pagamento (6.11)    | Pagamento PIX também no web.                                                                  | Só a criação e o acompanhamento da carteira do motorista. O pagamento PIX é feito no aplicativo.                                                                                                                          | O passageiro paga pelo celular, na aba Viagens do aplicativo.                                                                               |

As telas de login, cadastro, página inicial e design system não mudaram em relação aos wireframes.

<a name="solution"></a>

# 8. Projeto da Solução

Esta seção mostra as telas do aplicativo Android construído, capturadas em 06/12/2026 num celular real, ligado à API de produção (Render) e ao ambiente de testes (sandbox) do Asaas. As capturas seguem o caminho principal do sistema: um motorista publica uma carona, uma passageira encontra a carona e pede a vaga, o motorista aprova e a passageira recebe a cobrança PIX. Todas estão no tema escuro. Os wireframes de todas as telas, inclusive as do painel web, estão na seção 6.

## 8.1 Tela inicial

A tela inicial muda conforme o modo escolhido. No modo passageiro, ela leva à busca e mostra o acesso rápido às viagens e aos comprovantes, além das caronas sugeridas para as rotas que a pessoa costuma fazer. No modo motorista, ela mostra a próxima saída publicada, o valor arrecadado no mês, o número de passageiros transportados e a lista das próximas caronas.

<table><tr><td align="center"><img src="images/screenshots/mobile/mobile-home-passenger.png" alt="Início no modo passageiro" width="220" /><br />Modo passageiro</td><td align="center"><img src="images/screenshots/mobile/mobile-home-driver.png" alt="Início no modo motorista" width="220" /><br />Modo motorista</td></tr></table>

**Figura 17 – Tela inicial do aplicativo nos dois modos. Fonte: o próprio autor.**

## 8.2 Oferecer carona

O motorista informa a origem e o destino (com sugestões de endereço enquanto digita), a data, o horário, o número de vagas, o modelo do carro e a placa. O formulário mostra o valor que o passageiro vai pagar, separado em tarifa fixa e taxa de serviço. Depois de publicada, a carona aparece na lista "Caronas publicadas", com as opções de iniciar a corrida, editar e cancelar.

<table><tr><td align="center"><img src="images/screenshots/mobile/mobile-offer-ride.png" alt="Formulário de oferecer carona" width="220" /><br />Formulário preenchido</td><td align="center"><img src="images/screenshots/mobile/mobile-ride-published.png" alt="Carona publicada" width="220" /><br />Carona publicada</td></tr></table>

**Figura 18 – Publicação de uma carona pelo motorista. Fonte: o próprio autor.**

## 8.3 Buscar e solicitar carona

A passageira escolhe a origem, o destino e o dia. O resultado lista as caronas que saem perto da origem e chegam perto do destino, com o motorista, o carro, o horário, as vagas livres e o valor. Antes de enviar o pedido, uma janela de confirmação resume o motorista, a saída, o destino, o embarque e o total. Depois do envio, o cartão da carona passa a mostrar "Pedido enviado" e leva às viagens.

<table><tr><td align="center"><img src="images/screenshots/mobile/mobile-search-result.png" alt="Resultado da busca" width="220" /><br />Resultado da busca</td><td align="center"><img src="images/screenshots/mobile/mobile-request-seat.png" alt="Confirmação do pedido" width="220" /><br />Confirmação do pedido</td><td align="center"><img src="images/screenshots/mobile/mobile-request-sent.png" alt="Pedido enviado" width="220" /><br />Pedido enviado</td></tr></table>

**Figura 19 – Busca de carona e pedido de vaga pela passageira. Fonte: o próprio autor.**

## 8.4 Central de solicitações

O motorista vê os pedidos recebidos, com o nome, a instituição, o horário e o trajeto de cada um. Tocar no pedido abre o perfil do estudante. Nos pedidos pendentes, o motorista recusa ou aprova a vaga. Ao aprovar, a API gera a cobrança PIX no Asaas e o pedido passa para "Aprovada".

<table><tr><td align="center"><img src="images/screenshots/mobile/mobile-request-center.png" alt="Pedido pendente" width="220" /><br />Pedido pendente</td><td align="center"><img src="images/screenshots/mobile/mobile-request-approved.png" alt="Pedido aprovado" width="220" /><br />Pedido aprovado</td></tr></table>

**Figura 20 – Central de solicitações do motorista. Fonte: o próprio autor.**

## 8.5 Viagens e pagamento via PIX

Na aba Viagens, a passageira acompanha os próprios pedidos. Com a vaga aprovada, o pedido aparece como "Aguardando pagamento", com as opções de pagar e de cancelar. A tela de pagamento mostra o valor, o QR code, o tempo restante para pagar (15 minutos) e o botão que copia o código PIX. A confirmação do pagamento chega pelo webhook do Asaas e aparece nessa mesma tela, sem precisar atualizar.

<table><tr><td align="center"><img src="images/screenshots/mobile/mobile-trips-awaiting-payment.png" alt="Viagem aguardando pagamento" width="220" /><br />Aguardando pagamento</td><td align="center"><img src="images/screenshots/mobile/mobile-payment-pix.png" alt="Pagamento via PIX" width="220" /><br />Pagamento via PIX</td></tr></table>

**Figura 21 – Acompanhamento da viagem e pagamento via PIX. Fonte: o próprio autor.**

## 8.6 Meu resumo

A aba Resumo reúne as métricas do usuário, separadas entre passageiro e motorista. No modo passageiro, ela mostra o total gasto em caronas, o número de caronas realizadas e a nota média recebida, com o acesso ao histórico de caronas.

<img src="images/screenshots/mobile/mobile-my-summary.png" alt="Meu resumo" width="220" />

**Figura 22 – Resumo de métricas do passageiro. Fonte: o próprio autor.**

export interface HelpTopic {
    id: string;
    question: string;
    answer: string;
}

export const HELP_TOPICS: HelpTopic[] = [
    {
        id: 'pix-payment',
        question: 'Como funciona o pagamento por PIX?',
        answer: 'Depois que o motorista aprova sua vaga, você tem 15 minutos para pagar. Toque em "Pagar agora" na tela inicial para ver o QR Code ou copiar o código PIX. Se o tempo esgotar, a vaga é liberada automaticamente.',
    },
    {
        id: 'ratings',
        question: 'Como funcionam as avaliações?',
        answer: 'Quando a corrida termina, passageiro e motorista avaliam um ao outro. As notas aparecem no perfil de cada um e ajudam a comunidade a escolher com quem viajar.',
    },
    {
        id: 'cancel',
        question: 'Posso cancelar uma solicitação ou carona?',
        answer: 'Sim. A solicitação pode ser cancelada antes de o motorista aprovar, e a carona aprovada até o motorista iniciar a corrida. Se a carona for cancelada, ou se o motorista não iniciar a corrida em até 15 minutos depois do horário, o valor pago volta para você automaticamente.',
    },
    {
        id: 'payouts',
        question: 'Como configuro meus recebimentos?',
        answer: 'Para oferecer caronas, você vai criar uma carteira de recebimento no nosso parceiro de pagamentos. O valor de cada passageiro cai nela depois que o PIX é confirmado. Essa configuração chega em breve ao seu perfil.',
    },
    {
        id: 'price',
        question: 'O preço da carona pode mudar?',
        answer: 'Não. O preço é fixo e igual para todas as caronas. O passageiro paga esse valor mais a taxa do PIX, e o total aparece antes de você solicitar a vaga.',
    },
];

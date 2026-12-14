# Prints dos Wireframes

Organização das capturas de tela do protótipo navegável (Lovable) do UniCarona.

## Estrutura de pastas

Cada pasta representa um dos fluxos definidos no escopo do protótipo. Salve os
prints dentro da pasta correspondente, usando o prefixo `web-` ou `mobile-`
para indicar a plataforma da tela (algumas pastas exigem apenas uma versão,
conforme a coluna "Plataforma" de `docs/04-requirements.md`).

| Pasta                              | Conteúdo                                                               | Plataforma     |
| ----------------------------------- | ----------------------------------------------------------------------- | --------------- |
| `00-design-system/`                 | Paleta de cores (light/dark), tipografia, tamanhos e componentes base   | web e mobile    |
| `01-authentication/`                  | Cadastro e login (RF001, RF002, RF003)                                  | web e mobile    |
| `02-user/`                       | Logout, exclusão de conta e edição de perfil (RF004, RF005, RF006)      | web e mobile    |
| `03-ride/`                        | Criar, editar e cancelar anúncio de carona (RF011, RF012, RF013)        | web e mobile    |
| `04-profiles/`   | Visualização de perfil na busca/aprovação (RF015, RF017)                | web e mobile    |
| `05-dashboards/`                    | Dashboard do motorista e do passageiro (RF037, RF038)                   | web e mobile    |
| `06-search-and-request/`             | Busca, solicitação, aprovação e rejeição de carona (RF014, RF016, RF018, RF019) | apenas mobile   |
| `07-live-trip/`               | Detalhes da corrida com trajeto ao vivo e conclusão da viagem (RF032)   | apenas mobile   |
| `08-ratings/`                    | Avaliação de motorista e passageiro após a corrida (RF033, RF034)       | apenas mobile   |
| `09-history/`                     | Histórico de viagens e comprovantes (RF035, RF036)                      | apenas mobile   |
| `10-payments/`                    | Configuração da carteira/chave PIX de recebimento (RF010)               | apenas mobile   |
| `11-general/`                         | Telas gerais: home, notificações e central de ajuda                     | apenas mobile   |

## Convenção de nomes

`<platform>-<screen>.png`, por exemplo:

- `web-login.png`
- `mobile-login.png`
- `mobile-search-rides.png`

## Uso em `docs/06-wireframes.md`

Ao inserir os prints na documentação, referencie o caminho relativo a partir
de `docs/`, por exemplo:

```markdown
![Login (web)](images/wireframes/01-authentication/web-login.png)
```

As pastas `08` a `11` foram criadas para acomodar telas cujos RFs (avaliações,
histórico, pagamento/PIX e telas gerais) não estavam no escopo original,
mas fazem parte do protótipo navegável.

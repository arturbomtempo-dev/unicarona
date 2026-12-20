# UniCarona Documentation

This directory holds the UniCarona architecture document, split into chapters, along with the diagrams, wireframes and screenshots it references. The project overview, setup instructions and links are in the [main README](../README.md).

> **Note:** the documents were written in Brazilian Portuguese as part of a Software Engineering course. The descriptions below are in English for convenience.

## Chapters

| Chapter | Document                                                 | Description                                                                                                                    |
| ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1       | [Introduction](01-introduction.md)                       | Problem, objectives, definitions and abbreviations, and references.                                                            |
| 2       | [Product](02-product.md)                                 | Product vision, the product itself and the personas.                                                                           |
| 3       | [Business Model](03-business-model.md)                   | Customer and payer, value proposition, revenue model, initial economic feasibility and customer acquisition.                   |
| 4       | [Requirements](04-requirements.md)                       | Functional and non-functional requirements, architectural constraints and mechanisms, and business rules.                      |
| 5       | [Modeling](05-modeling.md)                               | User stories, logical view (architecture, classes, components and deployment) and data model.                                  |
| 6       | [Wireframes](06-wireframes.md)                           | Design system and the web and mobile wireframes of every flow.                                                                 |
| 7       | [Heuristic Evaluation](07-heuristic-evaluation.md)       | Usability evaluation of the interfaces, problems found, fixes and conclusion.                                                  |
| 8       | [Solution Design](08-solution.md)                        | Screenshots of the implemented solution, organized by main flow.                                                               |
| 9       | [Architecture Evaluation](09-architecture-evaluation.md) | Quality scenarios, evaluation of the non-functional requirements and evidence of the PIX payment and refund.                   |
| 10      | [Test Plan](10-test-plan.md)                             | Objective, scope, strategy, environment, acceptance criteria, test cases, results, known gaps and risks.                       |
| -       | [ATAM Report](atam/atam-report.md)                       | Technical report of the architecture evaluation with the ATAM method: utility tree, scenarios, trade-offs and recommendations. |

## Diagrams

| Diagram                                                     | Description                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [`architecture.png`](diagrams/architecture.png)             | Overview of the solution architecture, used in the modeling chapter.              |
| [`architecture-light.png`](diagrams/architecture-light.png) | Light version of the architecture overview, used in the ATAM report.              |
| [`classes.png`](diagrams/classes.png)                       | Class diagram of the domain.                                                      |
| [`components.png`](diagrams/components.png)                 | Component and deployment diagram.                                                 |
| [`er.svg`](diagrams/er.svg)                                 | Implemented data model: accounts, sessions, devices, wallets, rides and requests. |

## Images

| Folder                                                              | Contents                                            |
| ------------------------------------------------------------------- | --------------------------------------------------- |
| [`images/wireframes/`](images/wireframes)                           | Wireframes shown in the wireframes chapter.         |
| [`images/screenshots/`](images/screenshots)                         | Screenshots of the implemented solution.            |
| [`images/architecture-evaluation/`](images/architecture-evaluation) | Evidence collected for the architecture evaluation. |

## License

The documentation, diagrams and images in this directory are licensed under the [Creative Commons Attribution 4.0 International License (CC BY 4.0)](LICENSE.md). The source code of the project is licensed under the [MIT License](../LICENSE.md).

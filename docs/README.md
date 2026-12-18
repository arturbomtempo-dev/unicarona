# UniCarona: a university carpooling platform

> **Note:** this documentation was written in Brazilian Portuguese as part of a Software Engineering course. Section titles below are translated for convenience; the linked documents are in Portuguese.

**Artur Bomtempo Colen**

**Eduarda Vieira Gonçalves**

**Eric Gregório Leal**

**Giuliano Libanio Beghini Percope**

**Laura Campos Pontara Lopes**

**Sthel Felipe Torres**

---

Advisors:

**Prof. Cleiton Silva Tavares**

**Prof. Cristiano de Macêdo Neto**

**Prof. João Paulo Carneiro Aramuni**

---

_Software Engineering, Lourdes Campus_

_Institute of Informatics and Exact Sciences, Pontifical Catholic University of Minas Gerais (PUC Minas), Belo Horizonte, MG, Brazil_

---

_**Abstract**. The daily commute to university weighs on the budget of many students, and rides arranged in informal groups offer neither identity verification nor payment guarantees. This work presents UniCarona, a carpooling platform restricted to students with an institutional `.edu.br` email, made up of an Android app (React Native with Expo), a web dashboard (Nuxt) and an API (NestJS) backed by a PostgreSQL database on Supabase. Drivers publish a ride at a fixed price of R$ 6.00, passengers search for it and request a seat, and the approval generates a PIX charge, split automatically between driver and platform through the Asaas gateway, with automatic refunds on cancellations. The solution includes real-time ride tracking, push notifications, automatic cancellation when the driver does not show up, mutual ratings, trip history and a metrics dashboard. All 41 functional requirements were implemented, with automated tests across the three layers, and the architecture was evaluated with the ATAM method, measuring the six non-functional requirements. All infrastructure runs on free tiers._

---

## TABLE OF CONTENTS

1. [Introduction](01-introduction.md#introduction "Introduction") <br />
   1.1. Problem <br />
   1.2. Objectives <br />
   1.3. Definitions and Abbreviations <br />

2. [Our Product](02-product.md#product "Our Product") <br />
   2.1. Product Vision <br />
   2.2. Our Product <br />
   2.3. Personas <br />

3. [Business Model](03-business-model.md#business-model "Business Model") <br />
   3.1. Customer and Payer <br />
   3.2. Value Proposition <br />
   3.3. Revenue Model <br />
   3.4. Initial Economic Feasibility <br />
   3.5. Customer Acquisition <br />
   3.6. Business Model: Summary View <br />
   3.7. Business Summary <br />

4. [Requirements](04-requirements.md#requirements "Requirements") <br />
   4.1. [Functional Requirements](04-requirements.md#functional-requirements "Functional Requirements") <br />
   4.2. [Non-Functional Requirements](04-requirements.md#non-functional-requirements "Non-Functional Requirements") <br />
   4.3. [Architectural Constraints](04-requirements.md#architectural-constraints "Architectural Constraints") <br />
   4.4. [Architectural Mechanisms](04-requirements.md#architectural-mechanisms "Architectural Mechanisms") <br />
   4.5. [Business Rules](04-requirements.md#business-rules "Business Rules") <br />

5. [Modeling](05-modeling.md#modeling "Modeling and Architectural Design") <br />
   5.1. User Stories <br />
   5.2. Logical View <br />
   5.3. Data Model <br />

6. [Wireframes](06-wireframes.md#wireframes "Wireframes") <br />

7. [Heuristic Evaluation](07-heuristic-evaluation.md#heuristic-evaluation "Heuristic Evaluation") <br />

8. [Solution Design](08-solution.md#solution "Solution Design") <br />

9. [Architecture Evaluation](09-architecture-evaluation.md#architecture-evaluation "Architecture Evaluation") <br />
   9.1. Scenarios <br />
   9.2. Evaluation <br />
   9.3. Evidence: PIX Payment and Refund <br />

10. [Test Plan](10-test-plan.md#test-plan "Test Plan") <br />
    10.1. Objective <br />
    10.2. Scope <br />
    10.3. Strategy <br />
    10.4. Test Environment and Data <br />
    10.5. Acceptance Criteria <br />
    10.6. Test Cases <br />
    10.7. Execution and Results <br />
    10.8. Known Gaps <br />
    10.9. Risks <br />

[Tools](#tools "Tools")<br />

<a name="tools"></a>

# Tools

| Environment         | Platform         | Access                                                                                                                        |
| ------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Navigable prototype | Lovable          | https://carona-uni-amiga.lovable.app                                                                                          |
| Website hosting     | Vercel           | https://unicarona-app.vercel.app                                                                                              |
| Final presentation  | Vercel           | https://apresentacao-unicarona.vercel.app/                                                                                    |
| Final video         | YouTube          | https://www.youtube.com/watch?v=k_cgXKXcvXs                                                                                   |
| API hosting         | Render           | https://unicarona-api.onrender.com/api                                                                                        |
| API documentation   | Swagger          | `http://localhost:8000/api/docs` with the API running locally (disabled in production through the `SWAGGER_ENABLED` variable) |
| Android app         | Expo (EAS Build) | Internal-distribution APK, built for each release and shared by the team                                                      |

# License

Copyright (c) 2026 Artur Bomtempo Colen, Eduarda Vieira Gonçalves, Eric Gregório Leal, Giuliano Libanio Beghini Percope, Laura Campos Pontara Lopes and Sthel Felipe Torres.

The documentation, diagrams and images in this directory are licensed under the [Creative Commons Attribution 4.0 International License (CC BY 4.0)](LICENSE.md). The source code of the project is licensed under the [MIT License](../LICENSE.md).

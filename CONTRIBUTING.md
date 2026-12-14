# Contributing to UniCarona

Thank you for your interest in contributing to UniCarona. This guide describes how we work so that every change, whether code, documentation or configuration, is easy to review and safe to merge.

## Table of contents

- [Ground rules](#ground-rules)
- [Branching model](#branching-model)
- [Commit messages](#commit-messages)
- [Issues](#issues)
- [Pull requests](#pull-requests)

## Ground rules

1. **Never commit directly to `main`.** Every change reaches `main` through a pull request, so it is always reviewed.
2. **One branch per feature, fix or task.** Do not mix unrelated changes in the same branch; it keeps reviews focused and avoids conflicts.
3. **Every pull request needs at least one approving review** from someone other than its author. Do not merge your own pull request without a review unless it is absolutely necessary.
4. **Delete working branches after merging.** Remove your local copy with `git branch -d <branch>`.
5. **Never delete `main`**, and **never force-push to it.** Rewriting shared history can cause other contributors to lose work.
6. **Keep your branch up to date.** Pull frequently and bring the latest `main` into your branch before opening a pull request.
7. **Never commit secrets**: `.env` files, `google-services.json`, API keys, tokens or keystores. Use environment variables and keep them out of version control.

## Branching model

`main` holds the stable version of the project. Every merge into it comes from an approved pull request with passing continuous integration checks.

### Branch names

Use the format `<type>/<short-description>` in lowercase, separating words with hyphens. When the work is tracked by an issue, include its number, for example `docs/136-test-plan`.

| Type        | Use for                                           | Example                         |
| ----------- | ------------------------------------------------- | ------------------------------- |
| `feat/`     | A new feature                                     | `feat/user-signup`              |
| `fix/`      | A bug fix                                         | `fix/duplicate-cpf-validation`  |
| `docs/`     | Documentation-only changes                        | `docs/update-readme`            |
| `refactor/` | Code improvements that do not change behavior     | `refactor/clean-up-validations` |
| `test/`     | Adding or adjusting tests                         | `test/user-tests`               |
| `chore/`    | Maintenance, dependencies and build configuration | `chore/update-dependencies`     |
| `style/`    | Formatting changes that do not affect logic       | `style/standardize-css`         |

## Commit messages

This project follows the [Conventional Commits](https://www.conventionalcommits.org/) specification. Write messages **in English**, in the imperative mood, and explain _why_ the change was made rather than only what changed.

```
<type>[optional scope]: <description>

[optional body]
```

Example: `fix(mobile): allow signing out without internet`

Keep commits atomic: one logical change per commit.

| Type       | Meaning                                              |
| ---------- | ---------------------------------------------------- |
| `feat`     | A new feature                                        |
| `fix`      | A bug fix                                            |
| `docs`     | Documentation changes                                |
| `refactor` | A change that neither fixes a bug nor adds a feature |
| `test`     | Adding or correcting tests                           |
| `chore`    | Maintenance, dependencies and configuration          |
| `style`    | Formatting changes that do not affect logic          |

## Issues

Use the issue templates in `.github/ISSUE_TEMPLATE/` (**Task**, **Bug Report** and **Feature Request**) whenever you open an issue. They keep reports consistent and make work easy to trace.

## Pull requests

- Fill in the pull request template: what changes, how to test it, and the checklists.
- Link the related issue. Use `Closes #NN` when the pull request fully resolves it.
- Describe anything that was removed or moved.
- Before opening the pull request, run `format:check`, `lint`, `typecheck` and `test` in every project you changed.

If you are unsure about something, open a discussion or ask the maintainers before making changes that depart from these conventions.

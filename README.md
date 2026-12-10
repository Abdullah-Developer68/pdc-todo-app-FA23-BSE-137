# PDC Todo App - Jenkins CI/CD Pipeline

**CSC336 Parallel and Distributed Computing (DevOps) - Assignment 3**
Abdullah (FA23-BSE-137)

A small todo list web application used to demonstrate a complete CI/CD pipeline with
Jenkins running on an AWS EC2 instance.

| Part | Technology |
|------|------------|
| Web app | Node.js 22, Express 5, plain HTML/CSS/JavaScript front end |
| Database server | PostgreSQL 16 (separate Docker container) |
| Linting | ESLint 10 (checkstyle report shown by the Warnings NG plugin) |
| Unit tests | `node:test` |
| UI tests | Selenium 4 + pytest + Chromium in a separate Docker image |
| CI/CD | Jenkins declarative pipeline (Git, Pipeline, Docker Pipeline, GitHub, JUnit, Email Extension plugins) |

## Features

- Add, complete and delete todos. Every change is saved in PostgreSQL.
- `GET /health` reports the database connection and the Jenkins build that produced the image.
- REST API: `GET/POST /api/todos`, `PATCH/DELETE /api/todos/:id`.

## Pipeline stages (`Jenkinsfile`)

1. **Code Linting** - fetch the code from GitHub, run ESLint, publish the results in Jenkins.
2. **Code Build** - `npm ci`, unit tests, `npm run build` (syntax check + `dist/`), archive the build output.
3. **Containerized Deployment** - build the app image, start PostgreSQL and the app in separate
   containers on the `todo-net` network, check `http://localhost:3000/health`.
4. **Containerized Selenium Testing** - build the Selenium image from `selenium-tests/`, run the
   tests against the deployed app, save `test-reports/report.xml` (JUnit XML) and archive it.
5. **Email Notification** - email with the build number, status, build URL and `report.xml`
   attached, sent for successful and failed builds.

A GitHub webhook (`http://<jenkins>:8080/github-webhook/`) starts the pipeline on every push.

## Run locally

```bash
docker network create todo-net
docker run -d --name todo-db --network todo-net -e POSTGRES_DB=tododb \
  -e POSTGRES_USER=todo -e POSTGRES_PASSWORD=secret postgres:16-alpine
npm ci && npm run build
docker build -t pdc-todo-app .
docker run -d --name todo-app --network todo-net -p 3000:3000 \
  -e PGHOST=todo-db -e PGUSER=todo -e PGDATABASE=tododb -e PGPASSWORD=secret pdc-todo-app
docker build -t pdc-todo-selenium selenium-tests
docker run --rm --network todo-net -v "$PWD/test-reports:/reports" pdc-todo-selenium
```

## Project layout

```
src/                 Express server, routes, PostgreSQL access, input validation
public/              Front end (HTML, CSS, JavaScript)
test/                Unit tests (node:test)
scripts/build.js     Build step used by Jenkins
selenium-tests/      Selenium test cases and their Docker image
Dockerfile           Application image
Jenkinsfile          CI/CD pipeline
eslint.config.js     Lint rules
```

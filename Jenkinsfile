// CI/CD pipeline for the PDC Todo app (Node.js + Express + PostgreSQL)
// CSC336 Assignment 3 - Abdullah (FA23-BSE-137)
//
// Plugins used: Git, Pipeline, Docker Pipeline, GitHub (webhook trigger),
// Warnings Next Generation (lint report), JUnit, Email Extension.

def sendBuildEmail() {
    def status = currentBuild.currentResult == 'SUCCESS' ? 'SUCCESS' : 'FAILURE'
    def color = status == 'SUCCESS' ? '#207227' : '#c0392b'
    emailext(
        to: env.NOTIFY_TO,
        subject: "Jenkins build #${env.BUILD_NUMBER} of ${env.JOB_NAME}: ${status}",
        mimeType: 'text/html',
        attachmentsPattern: 'test-reports/report.xml',
        body: """
            <h2 style="color:${color}">Build ${status}</h2>
            <table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif">
              <tr><td><b>Job</b></td><td>${env.JOB_NAME}</td></tr>
              <tr><td><b>Build number</b></td><td>#${env.BUILD_NUMBER}</td></tr>
              <tr><td><b>Status</b></td><td style="color:${color}"><b>${status}</b></td></tr>
              <tr><td><b>Build URL</b></td><td><a href="${env.BUILD_URL}">${env.BUILD_URL}</a></td></tr>
              <tr><td><b>Commit</b></td><td>${env.GIT_COMMIT ?: 'n/a'}</td></tr>
              <tr><td><b>Selenium tests</b></td><td>\${TEST_COUNTS,var="total"} run, \${TEST_COUNTS,var="pass"} passed, \${TEST_COUNTS,var="fail"} failed</td></tr>
              <tr><td><b>Application</b></td><td><a href="${env.APP_PUBLIC_URL}">${env.APP_PUBLIC_URL}</a></td></tr>
            </table>
            <p>The Selenium test report (report.xml, JUnit XML format) is attached.</p>
        """
    )
    env.EMAIL_SENT = 'true'
}

pipeline {
    agent any

    options {
        timestamps()
        skipDefaultCheckout()   // the code is fetched inside the Code Linting stage
        buildDiscarder(logRotator(numToKeepStr: '20'))
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        NODE_IMAGE     = 'node:22-alpine'
        APP_IMAGE      = 'pdc-todo-app'
        TEST_IMAGE     = 'pdc-todo-selenium'
        APP_NETWORK    = 'todo-net'
        APP_CONTAINER  = 'todo-app'
        DB_CONTAINER   = 'todo-db'
        APP_PORT       = '3000'
        APP_PUBLIC_URL = 'http://100.30.60.172:3000/'
        NOTIFY_TO      = 'randomforuni0@gmail.com'
    }

    stages {
        stage('Code Linting') {
            steps {
                script {
                    // Fetch the source code from GitHub and remember the commit for the build info
                    def scmVars = checkout scm
                    env.GIT_COMMIT = scmVars.GIT_COMMIT
                    echo "Building commit ${env.GIT_COMMIT}"
                    docker.image(env.NODE_IMAGE).inside('-e HOME=/tmp -e npm_config_cache=/tmp/.npm') {
                        sh 'npm ci --no-audit --no-fund'
                        sh 'mkdir -p reports'
                        // Human readable output in the console log
                        sh 'npx eslint . --format stylish || true'
                        // Machine readable report for Jenkins. Lint errors fail the stage.
                        sh 'npx eslint . --format checkstyle --output-file reports/eslint-checkstyle.xml'
                    }
                }
            }
            post {
                always {
                    recordIssues(
                        enabledForFailure: true,
                        tools: [checkStyle(id: 'eslint', name: 'ESLint', pattern: 'reports/eslint-checkstyle.xml')],
                        qualityGates: [[threshold: 1, type: 'TOTAL_ERROR', unstable: false]]
                    )
                }
            }
        }

        stage('Code Build') {
            steps {
                script {
                    docker.image(env.NODE_IMAGE).inside('-e HOME=/tmp -e npm_config_cache=/tmp/.npm') {
                        sh 'node --version && npm --version'
                        sh 'npm ci --no-audit --no-fund'      // resolve dependencies from package-lock.json
                        sh 'npm test'                         // unit tests must pass before packaging
                        sh 'npm run build'                    // syntax check + dist/ + build-info.json
                    }
                }
                sh 'tar -czf pdc-todo-app-build-${BUILD_NUMBER}.tar.gz dist'
                archiveArtifacts artifacts: "pdc-todo-app-build-${env.BUILD_NUMBER}.tar.gz", fingerprint: true
            }
        }

        stage('Containerized Deployment') {
            steps {
                script {
                    def appImage = docker.build("${env.APP_IMAGE}:${env.BUILD_NUMBER}")
                    appImage.tag('latest')
                }
                withCredentials([string(credentialsId: 'todo-db-password', variable: 'DB_PASSWORD')]) {
                    sh '''
                        docker network inspect "$APP_NETWORK" >/dev/null 2>&1 || docker network create "$APP_NETWORK"

                        # Database server in its own container (data kept in a named volume)
                        if [ -z "$(docker ps -q -f name=^${DB_CONTAINER}$)" ]; then
                            docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 || true
                            docker run -d --name "$DB_CONTAINER" --network "$APP_NETWORK" --restart unless-stopped \
                                -e POSTGRES_DB=tododb -e POSTGRES_USER=todo -e POSTGRES_PASSWORD="$DB_PASSWORD" \
                                -v todo-db-data:/var/lib/postgresql/data \
                                postgres:16-alpine
                        fi
                        for i in $(seq 1 30); do
                            docker exec "$DB_CONTAINER" pg_isready -U todo -d tododb && break
                            sleep 2
                        done

                        # Application container, replaced on every build
                        docker rm -f "$APP_CONTAINER" >/dev/null 2>&1 || true
                        docker run -d --name "$APP_CONTAINER" --network "$APP_NETWORK" --restart unless-stopped \
                            -p "$APP_PORT:3000" \
                            -e PGHOST="$DB_CONTAINER" -e PGUSER=todo -e PGDATABASE=tododb -e PGPASSWORD="$DB_PASSWORD" \
                            "$APP_IMAGE:$BUILD_NUMBER"
                    '''
                }
                sh '''
                    echo "Containers on the $APP_NETWORK network:"
                    docker ps --filter "network=$APP_NETWORK" --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'

                    # The app must answer on its published port and report a working database connection
                    for i in $(seq 1 30); do
                        if docker run --rm --network host curlimages/curl:8.11.1 -fsS "http://localhost:$APP_PORT/health"; then
                            echo
                            echo "Application is reachable on port $APP_PORT and connected to PostgreSQL"
                            exit 0
                        fi
                        sleep 2
                    done
                    docker logs "$APP_CONTAINER"
                    exit 1
                '''
            }
        }

        stage('Containerized Selenium Testing') {
            steps {
                script {
                    def testImage = docker.build("${env.TEST_IMAGE}:${env.BUILD_NUMBER}", 'selenium-tests')
                    sh 'rm -rf test-reports && mkdir -p test-reports'
                    // A failed test marks the build FAILURE, but the email stage still runs
                    catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                        testImage.inside("--network ${env.APP_NETWORK} --shm-size=1g " +
                                         "-e APP_URL=http://${env.APP_CONTAINER}:3000 -e REPORTS_DIR=${env.WORKSPACE}/test-reports") {
                            sh 'cd /tests && pytest --junitxml="$REPORTS_DIR/report.xml"'
                        }
                    }
                }
                sh '''
                    echo "Rows in the todos table after the tests:"
                    docker exec "$DB_CONTAINER" psql -U todo -d tododb -c "SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE done) AS done FROM todos;"
                '''
            }
            post {
                always {
                    junit testResults: 'test-reports/report.xml', allowEmptyResults: true
                    archiveArtifacts artifacts: 'test-reports/**', allowEmptyArchive: true, fingerprint: true
                }
            }
        }

        stage('Email Notification') {
            steps {
                script {
                    sendBuildEmail()
                }
            }
        }
    }

    post {
        always {
            script {
                // If an earlier stage stopped the pipeline, the email is sent from here
                if (env.EMAIL_SENT != 'true') {
                    sendBuildEmail()
                }
            }
        }
    }
}

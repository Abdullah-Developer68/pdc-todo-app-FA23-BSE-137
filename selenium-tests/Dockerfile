# Selenium test image: Python + pytest + Selenium + Chromium + ChromeDriver
# with the test cases copied in. Jenkins runs it on the same Docker network
# as the deployed app and points it at APP_URL.
FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium chromium-driver \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /tests/requirements.txt
RUN pip install --no-cache-dir -r /tests/requirements.txt

ENV CHROME_BIN=/usr/bin/chromium \
    CHROMEDRIVER=/usr/bin/chromedriver \
    APP_URL=http://todo-app:3000 \
    REPORTS_DIR=/reports \
    HOME=/tmp \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /tests
COPY conftest.py test_todo_app.py pytest.ini /tests/

CMD ["sh", "-c", "pytest /tests --junitxml=${REPORTS_DIR}/report.xml"]

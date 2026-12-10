"""Shared Selenium fixtures for the PDC Todo app tests."""
import os
import pathlib
import uuid

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_URL = os.environ.get("APP_URL", "http://localhost:3000").rstrip("/")
REPORTS_DIR = pathlib.Path(os.environ.get("REPORTS_DIR", "test-reports"))
SCREENSHOT_DIR = REPORTS_DIR / "screenshots"


@pytest.fixture
def driver():
    options = Options()
    for arg in ("--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
                "--disable-gpu", "--window-size=1280,900"):
        options.add_argument(arg)
    options.binary_location = os.environ.get("CHROME_BIN", "/usr/bin/chromium")
    service = Service(os.environ.get("CHROMEDRIVER", "/usr/bin/chromedriver"))
    browser = webdriver.Chrome(service=service, options=options)
    browser.implicitly_wait(2)
    browser.get(APP_URL)
    yield browser
    browser.quit()


@pytest.fixture
def unique_title():
    """A todo title that no other test (or earlier build) has used."""
    return f"Selenium task {uuid.uuid4().hex[:8]}"


def save_screenshot(browser, name):
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    browser.save_screenshot(str(SCREENSHOT_DIR / f"{name}.png"))

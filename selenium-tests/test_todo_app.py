"""Selenium functional tests for the PDC Todo app.

The tests drive a real Chromium browser against the deployed app
(APP_URL, http://todo-app:3000 inside the Docker network). Every todo
they create is written to PostgreSQL through the app's REST API, so the
reload checks prove that the data really comes back from the database.
"""
from selenium.common.exceptions import StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

from conftest import save_screenshot

STUDENT_NAME = "Abdullah"
ROLL_NUMBER = "FA23-BSE-137"


def wait(driver, seconds=10):
    # The list is re-drawn after every change, so old element references can go stale
    return WebDriverWait(driver, seconds, ignored_exceptions=[StaleElementReferenceException])


def add_todo(driver, title):
    box = driver.find_element(By.ID, "new-todo")
    box.clear()
    box.send_keys(title)
    driver.find_element(By.ID, "add-btn").click()
    xpath = f"//ul[@id='todo-list']/li[span[@class='title' and text()='{title}']]"
    return wait(driver).until(EC.presence_of_element_located((By.XPATH, xpath)))


def is_done(driver, title):
    items = find_todo(driver, title)
    return bool(items) and "done" in items[0].get_attribute("class").split()


def find_todo(driver, title):
    xpath = f"//ul[@id='todo-list']/li[span[@class='title' and text()='{title}']]"
    return driver.find_elements(By.XPATH, xpath)


def test_home_page_loads(driver):
    assert driver.title == f"PDC Todo App | {STUDENT_NAME} | {ROLL_NUMBER}"
    assert driver.find_element(By.ID, "page-heading").text == "PDC Todo App"
    assert driver.find_element(By.ID, "student-name").text == STUDENT_NAME
    assert driver.find_element(By.ID, "roll-number").text == ROLL_NUMBER


def test_app_is_connected_to_database(driver):
    status = driver.find_element(By.ID, "db-status")
    wait(driver).until(lambda d: "connected" in status.text or "unreachable" in status.text)
    assert status.text.startswith("Database: connected (PostgreSQL")


def test_add_todo(driver, unique_title):
    item = add_todo(driver, unique_title)
    assert item.find_element(By.CLASS_NAME, "title").text == unique_title
    assert driver.find_element(By.ID, "new-todo").get_attribute("value") == ""
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", item)
    save_screenshot(driver, "todo_added")


def test_todo_is_saved_in_database(driver, unique_title):
    add_todo(driver, unique_title)
    driver.refresh()  # the list is loaded again from PostgreSQL
    wait(driver).until(lambda d: len(find_todo(d, unique_title)) == 1)


def test_mark_todo_as_done(driver, unique_title):
    item = add_todo(driver, unique_title)
    item.find_element(By.CLASS_NAME, "toggle").click()
    wait(driver).until(lambda d: is_done(d, unique_title))

    driver.refresh()  # the done flag must come back from the database
    wait(driver).until(lambda d: is_done(d, unique_title))
    assert find_todo(driver, unique_title)[0].find_element(By.CLASS_NAME, "toggle").is_selected()


def test_delete_todo(driver, unique_title):
    item = add_todo(driver, unique_title)
    item.find_element(By.CLASS_NAME, "delete").click()
    wait(driver).until(lambda d: len(find_todo(d, unique_title)) == 0)

    driver.refresh()
    driver.find_element(By.ID, "todo-list")
    assert find_todo(driver, unique_title) == []


def test_empty_todo_is_rejected(driver):
    before = len(driver.find_elements(By.CSS_SELECTOR, "#todo-list li"))
    driver.find_element(By.ID, "add-btn").click()
    error = driver.find_element(By.ID, "form-error")
    wait(driver).until(EC.visibility_of(error))
    assert error.text == "Please enter a todo title."
    assert len(driver.find_elements(By.CSS_SELECTOR, "#todo-list li")) == before

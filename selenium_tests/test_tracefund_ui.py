import sys
import requests
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
from webdriver_manager.chrome import ChromeDriverManager

BACKEND_URL = "http://localhost:8000"
FRONTEND_URL = "http://localhost:3000"


def setup_driver():
    """Launch headless Chrome (auto-downloads matching chromedriver)."""
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--window-size=1920,1080")
    opts.add_argument("--disable-gpu")
    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service, options=opts)
    driver.implicitly_wait(10)
    return driver


def check(name, fn, results):
    """Run one test and record PASS/FAIL."""
    try:
        fn()
        print(f"[PASS] {name}")
        results.append((name, True))
    except Exception as e:
        import traceback
        print(f"[FAIL] {name} -> {type(e).__name__}: {e}")
        traceback.print_exc()
        results.append((name, False))


def test_backend_health():
    r = requests.get(BACKEND_URL + "/", timeout=10)
    assert r.status_code == 200, f"status {r.status_code}"


def test_backend_spend_rules():
    r = requests.get(BACKEND_URL + "/spend-rules", timeout=10)
    rules = r.json()
    names = {x["fund_type"] for x in rules}
    assert {"Food", "Medicine", "Education"} <= names, f"got {names}"


def test_landing_page(driver):
    driver.get(FRONTEND_URL)
    WebDriverWait(driver, 20).until(lambda d: "TraceFund" in d.page_source)
    assert "TraceFund" in driver.page_source


def test_login_page_fields(driver):
    driver.get(f"{FRONTEND_URL}/login")
    wait = WebDriverWait(driver, 20)
    # Login page uses type="text" for email + class .input-field
    wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input.input-field[type='text']")))
    driver.find_element(By.CSS_SELECTOR, "input.input-field[type='password']")


def test_register_page_fields(driver):
    driver.get(f"{FRONTEND_URL}/register")
    wait = WebDriverWait(driver, 20)
    wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='text'], input[name='name']")))


def test_public_transparency_page(driver):
    driver.get(f"{FRONTEND_URL}/public")
    WebDriverWait(driver, 20).until(lambda d: "TraceFund" in d.page_source or "Public" in d.page_source)
    src = driver.page_source.lower()
    assert "tracefund" in src or "transparency" in src or "public" in src


def _wait_text(driver, needle, timeout=30):
    """Wait until `needle` appears in the rendered page (React needs time)."""
    try:
        WebDriverWait(driver, timeout).until(lambda d: needle in d.page_source)
    except Exception:
        raise AssertionError(
            f"'{needle}' not found within {timeout}s at {driver.current_url} "
            f"— body[:300]={driver.find_element(By.TAG_NAME, 'body').text[:300]!r}"
        )
    return driver.find_element(By.TAG_NAME, "body").text


def _login(driver, email, password):
    """Perform a UI login and wait for the role-based redirect."""
    driver.get(f"{FRONTEND_URL}/login")
    wait = WebDriverWait(driver, 20)
    em = wait.until(EC.presence_of_element_located(
        (By.CSS_SELECTOR, "input.input-field[type='text']")))
    pwd = driver.find_element(By.CSS_SELECTOR, "input.input-field[type='password']")
    btn = driver.find_element(By.CSS_SELECTOR, "button[type='submit']")
    em.click()
    em.send_keys(email)
    pwd.click()
    pwd.send_keys(password)
    btn.click()
    try:
        WebDriverWait(driver, 20).until(lambda d: "/login" not in d.current_url)
    except Exception:
        body = driver.find_element(By.TAG_NAME, "body").text[:400]
        raise AssertionError(f"login did not redirect (still {driver.current_url}) — body={body!r}")


def test_login_flow_and_role_redirect(driver):
    """Real login: beneficiary -> /beneficiary wallet renders category balances."""
    _login(driver, "ben@tracefund.gov", "ben123")
    assert "/beneficiary" in driver.current_url, driver.current_url
    _wait_text(driver, "Wallet")


def test_auditor_dashboard_flags_render(driver):
    """Real login: auditor -> fraud dashboard shows alerts table or empty state."""
    _login(driver, "auditor.seed@tracefund.gov", "audit123")
    assert "/auditor" in driver.current_url, driver.current_url
    _wait_text(driver, "Fraud Detection Engine")


def test_spend_rules_page_renders(driver):
    """Auditor login -> Spend Rules page shows the three categories."""
    _login(driver, "auditor.seed@tracefund.gov", "audit123")
    driver.get(f"{FRONTEND_URL}/auditor/limits")
    _wait_text(driver, "Category Spend Rules")
    body = driver.find_element(By.TAG_NAME, "body").text
    for cat in ("Food", "Medicine", "Education"):
        assert cat in body, f"{cat} rule row missing"


def main():
    print("\n=== TraceFund Selenium UI Test Suite ===\n")
    results = []

    check("Backend health (GET /)", test_backend_health, results)
    check("Backend spend-rules seeded", test_backend_spend_rules, results)

    try:
        driver = setup_driver()
    except Exception as e:
        print(f"[FAIL] Chrome driver setup -> {e}")
        print("\nInstall Google Chrome if not present. Aborting UI tests.\n")
        sys.exit(1)

    check("Landing page renders", lambda: test_landing_page(driver), results)
    check("Login page fields", lambda: test_login_page_fields(driver), results)
    check("Register page fields", lambda: test_register_page_fields(driver), results)
    check("Public transparency renders", lambda: test_public_transparency_page(driver), results)
    check("Beneficiary login -> wallet", lambda: test_login_flow_and_role_redirect(driver), results)
    check("Auditor login -> fraud dashboard", lambda: test_auditor_dashboard_flags_render(driver), results)
    check("Auditor Spend Rules page", lambda: test_spend_rules_page_renders(driver), results)

    driver.quit()

    passed = sum(1 for _, ok in results if ok)
    total = len(results)
    print(f"\n=== Result: {passed}/{total} passed ===")
    for name, ok in results:
        print(f"  {'PASS' if ok else 'FAIL'}  {name}")

    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()

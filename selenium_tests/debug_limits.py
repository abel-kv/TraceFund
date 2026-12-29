import time
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
from webdriver_manager.chrome import ChromeDriverManager

o = Options()
o.add_argument("--headless=new")
o.add_argument("--disable-gpu")
o.add_argument("--window-size=1920,1080")
d = webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=o)
d.get("http://localhost:3000/login")
w = WebDriverWait(d, 20)
em = w.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input.input-field[type='text']")))
pw = d.find_element(By.CSS_SELECTOR, "input.input-field[type='password']")
em.send_keys("auditor.seed@tracefund.gov")
pw.send_keys("audit123")
d.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
WebDriverWait(d, 20).until(lambda x: "/login" not in x.current_url)
d.get("http://localhost:3000/auditor/limits")
for i in range(8):
    time.sleep(1)
    print(i, d.current_url)
body = d.find_element(By.TAG_NAME, "body").text
print("HAS TITLE:", "Category Spend Rules" in body)
print("BODY:", body[:700].replace("\n", " | "))
d.quit()

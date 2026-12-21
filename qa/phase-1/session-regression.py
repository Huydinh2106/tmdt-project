"""Opt-in E2E test using one QA account on the configured project.

Run against a loopback production build. Supply QA_EMAIL and QA_PASSWORD via
the caller's private environment. Only the session created here is signed out.
"""

import argparse
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def verify(browser, base, results):
    context = browser.new_context(viewport={"width": 1440, "height": 960}, locale="vi-VN")
    page = context.new_page()
    page.set_default_timeout(35000)
    page.goto(base + "/login", wait_until="domcontentloaded")
    page.locator("input[name=email]").fill(os.environ["QA_EMAIL"])
    page.locator("input[name=password]").fill(os.environ["QA_PASSWORD"])
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.wait_for_url(base + "/")
    page.goto(base + "/map", wait_until="domcontentloaded")
    account = 'button[aria-label^="Tài khoản "]:visible'
    page.locator(account).first.wait_for()
    results["login"] = True
    page.locator(".gis-nav-rail button").filter(has_text="Mặt bằng").first.click()
    panel = page.locator("#gis-sidebar")
    panel.get_by_text("Chọn mẫu", exact=True).first.wait_for(timeout=45000)
    results["grid"] = True
    panel.get_by_role("button", name="Tài chính", exact=True).first.click()
    price = panel.get_by_label(re.compile("Giá trị đơn"))
    for value in ("45.000", "45000", "45 000"):
        price.fill("")
        price.press_sequentially(value)
        price.press("Tab")
        expect(panel).to_contain_text("86 đơn/ngày")
        expect(panel).to_contain_text("202,5 tr. đ")
        results["FIN-B2 " + value] = True
    panel.get_by_role("button", name="Vị trí", exact=True).first.click()
    panel.get_by_text("Chọn mẫu", exact=True).first.click()
    expect(page.locator(".gis-research-rank")).to_have_count(5, timeout=40000)
    results["markers"] = 5

    second = context.new_page()
    second.goto(base + "/map", wait_until="domcontentloaded")
    second.locator(account).first.click()
    second.get_by_role("button", name="Đăng xuất").click()
    second.wait_for_url(base + "/login")
    results["signed-out-in-second-tab"] = True
    page.bring_to_front()
    # Headless engines may keep both tabs visible. Trigger the usual focus check.
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    page.get_by_text("Đăng nhập để tiếp tục", exact=True).first.wait_for(timeout=25000)
    expect(page.locator(account)).to_have_count(0)
    expect(page.locator(".gis-research-rank")).to_have_count(0)
    expect(panel.get_by_text("Chọn mẫu", exact=True)).to_have_count(0)
    results["NET-02 session cleared on return"] = True
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=["chromium", "firefox"], default="chromium")
    parser.add_argument("--port", type=int, default=3211)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    if not all(os.getenv(name) for name in ("QA_EMAIL", "QA_PASSWORD")):
        parser.error("QA_EMAIL and QA_PASSWORD are required for this test")
    results = {}
    try:
        with sync_playwright() as playwright:
            options = {}
            if args.browser == "chromium":
                options = dict(executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"),
                               args=["--enable-unsafe-swiftshader"])
            browser = getattr(playwright, args.browser).launch(**options)
            results["version"] = browser.version
            verify(browser, f"http://127.0.0.1:{args.port}", results)
            browser.close()
    except Exception as error:
        # Playwright errors may contain the values passed to fill().
        results["error"] = type(error).__name__
        raise SystemExit(1) from None
    finally:
        print(results)
        if args.out:
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_text(json.dumps(results, indent=2), encoding="utf8")

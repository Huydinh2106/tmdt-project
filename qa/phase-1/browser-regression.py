"""Run with Python 3.11+, Playwright Chromium and npm ci in mcp-server.

python qa/phase-1/browser-regression.py --stress
Pass --cache path/to/cloud.json to supply a read-only snapshot instead of the synthetic default.
Fixture format: meta (array), tiles (four GeoJSON collections ordered S to N), wards
and income (GeoJSON). Use --income to supply a separate ward income collection.
No browser credentials or actual database operations are used.
"""

import argparse
import asyncio
import csv
import math
import json
import os
import re
import statistics
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import TimeoutError, async_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
DESKTOP = {"width": 1440, "height": 900}
RESULTS = ROOT / "output" / "qa" / "phase-1-retest" / "ui"
BOUNDS = [20.53, 20.85, 21.02, 21.18]
MODES = ["market", "network", "buffer", "screen", "stress"]


class Session:
    """Isolated browser page. Only the Next map page and real map assets are allowed through."""

    def __init__(self, page, cache, url, folder, mode):
        self.page = page
        self.sidebar = page.locator("#gis-sidebar")
        self.cache = cache
        self.url = url
        self.folder = folder
        self.mode = mode
        self.fault = ""
        self.gate = asyncio.Event()
        if mode != "market":
            self.gate.set()
        self.results = {
            "mode": mode,
            "checks": {},
            "observations": {},
            "requests": [],
            "exceptions": [],
            "metrics": {},
        }
        self.log = self.results["requests"]

    def record(self, key, value):
        self.results["observations"][key] = value
        self.save()

    def save(self):
        (self.folder / (self.mode + ".json")).write_text(
            json.dumps(self.results, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    async def check(self, name, condition, actual, picture=True):
        self.results["checks"][name] = {
            "status": "PASS" if condition else "FAIL",
            "actual": actual,
        }
        self.save()
        print(name, "PASS" if condition else "FAIL", flush=True)
        if picture or not condition:
            await self.page.screenshot(
                path=self.folder / (name + ".png"), timeout=20000
            )

    def response(self, name, body):
        if name == "list_h3_datasets":
            if self.fault == "auth":
                return 401, {"message": "Expired", "code": "PGRST303"}
            if self.fault == "server":
                return 503, {"message": "Unavailable"}
            return 200, self.cache["meta"]
        if name == "search_pois":
            return 200, {"items": [], "limit": body["p_limit"], "offset": body["p_offset"], "total": 0}
        if name == "get_layer_geojson":
            slug = body["layer_slug"]
            if slug == "dan-so":
                return 200, self.cache["income"]
            if slug == "dia-gioi":
                if self.fault == "ward":
                    return 500, {"message": "Unavailable"}
                return 200, self.cache["wards"]
            if slug == "h3":
                if self.fault == "auth-tile":
                    return 401, {"message": "Expired"}
                return 200, self.cache["tiles"][BOUNDS.index(body["south"])]
            return 200, {"type": "FeatureCollection", "features": []}
        if name == "analyze_buffer_zone":
            return 200, {"totalPois": 38, "demographics": {"estimatedPopulation": 3800}}
        if name == "analyze_multi_ring_buffer":
            rings = []
            for i, radius in enumerate(body["p_radii_meters"]):
                rings.append(
                    {
                        "innerRadiusMeters": rings[-1]["radiusMeters"] if rings else 0,
                        "radiusMeters": radius,
                        "cumulative": {
                            "areaKm2": 3 * (i + 1),
                            "totalPois": 38 * (i + 1),
                        },
                        "band": {"areaKm2": 3, "totalPois": 38},
                    }
                )
            return 200, {"rings": rings}
        return 200, []

    async def route(self, route):
        req = route.request
        url = urlparse(req.url)
        if (
            url.hostname in {"127.0.0.1", "localhost"}
            and req.is_navigation_request()
            and url.path == "/map"
        ):
            response = await route.fetch(timeout=60000)
            html = await response.text()
            # Only a browser prop is substituted. The original guest HTML causes the expected React 418.
            html = html.replace(
                r"\"userId\":null",
                r"\"userId\":\"00000000-0000-4000-8000-000000000123\"",
            )
            if self.mode != "market":
                html = html.replace(r"\"mapEnabled\":true", r"\"mapEnabled\":false")
            await route.fulfill(response=response, body=html)
        elif url.path.startswith("/rest/v1/") or (url.hostname or "").endswith(
            ".supabase.co"
        ):
            name = url.path.split("/")[-1]
            body = req.post_data_json if req.post_data else {}
            status, payload = self.response(name, body)
            encoded = json.dumps(
                payload, ensure_ascii=False, separators=(",", ":")
            ).encode()
            self.log.append([name, body.get("layer_slug"), status, len(encoded)])
            await route.fulfill(
                status=status,
                content_type="application/json",
                body=encoded,
                headers={"Access-Control-Allow-Origin": "*"},
            )
        elif req.method not in ("GET", "HEAD"):
            await route.abort()
        else:
            if url.path == "/maps/nam-bo.geojson" or (
                url.path.startswith("/api/wemap/") and url.path.endswith("style.json")
            ):
                await self.gate.wait()
            await route.continue_()

    def button(self, label):
        return self.sidebar.get_by_role("button", name=label, exact=True).first

    def rail(self, label):
        return self.page.locator(".gis-nav-rail button").filter(has_text=label).first

    async def start(self, tab="Mặt bằng", offline=False):
        await self.page.goto(self.url, wait_until="domcontentloaded", timeout=60000)
        await self.page.get_by_text("Tài khoản", exact=True).first.wait_for(
            state="attached"
        )
        if self.mode != "market":
            await self.page.locator("canvas").first.wait_for(timeout=30000)
        if offline:
            # Finish the initial document and offline map before simulating a connection loss.
            await self.page.locator(".gis-map-loading").wait_for(
                state="hidden", timeout=30000
            )
            await self.page.wait_for_timeout(500)
            await self.page.context.set_offline(True)
        await self.rail(tab).click()

    async def ready(self):
        self.gate.set()
        await self.page.locator(".gis-map-loading").wait_for(
            state="hidden", timeout=45000
        )
        if await self.page.get_by_text("Bản đồ ngoại tuyến", exact=True).is_visible():
            await self.page.get_by_text("Bản đồ ngoại tuyến", exact=True).click()
        await expect(self.button("Chọn điểm")).to_be_enabled(timeout=30000)
        await self.button("Chọn mẫu").wait_for(timeout=20000)
        await self.page.wait_for_timeout(500)

    async def market(self):
        await self.start()
        await self.button("Chọn mẫu").wait_for(timeout=20000)
        loading = await self.page.locator(".gis-map-loading").is_visible()
        locked = [await self.button(x).is_disabled() for x in ("Chọn điểm", "Vẽ vùng")]
        await self.check(
            "UI-04", loading and all(locked), {"loading": loading, "locked": locked}
        )
        await self.ready()
        await self.page.set_viewport_size({"width": 1024, "height": 768})
        await self.page.wait_for_timeout(1200)
        pins = await self.page.locator(
            ".gis-research-rank"
        ).evaluate_all("""els=>els.map(e=>{
            const r=e.getBoundingClientRect();
            return [Number(e.dataset.rank),r.left,r.top,r.right,r.bottom,e.innerText]})""")
        overlaps = []
        for i, a in enumerate(pins):
            for b in pins[i + 1 :]:
                # The badges are circles. Axis-aligned boxes can intersect at their corners.
                distance = math.hypot(
                    (a[1] + a[3] - b[1] - b[3]) / 2, (a[2] + a[4] - b[2] - b[4]) / 2
                )
                if distance < (a[3] - a[1] + b[3] - b[1]) / 2:
                    overlaps.append([a[0], b[0]])
        ok = sorted(p[0] for p in pins) == [1, 2, 3, 4, 5] and all(
            0 < p[1] < p[3] <= 1024 and 0 < p[2] < p[4] <= 768 for p in pins
        )
        await self.check(
            "UI-01", ok and not overlaps, {"pins": pins, "overlap": overlaps}
        )
        await self.page.set_viewport_size(DESKTOP)
        await self.button("Thiếu cung").click()

        def ranks():
            return self.sidebar.locator("button:has(strong)").all_inner_texts()

        baseline = await ranks()
        details = self.sidebar.get_by_text("Tiêu chí và bộ lọc", exact=True)
        await self.button("Phù hợp").click()
        await details.click()
        for slider in await self.sidebar.get_by_role("slider").all():
            await slider.press("Home")
        await self.button("Thiếu cung").click()
        now = await ranks()
        await self.check(
            "UI-02",
            len(baseline) == 5 and now == baseline,
            {"default": baseline, "zero": now},
        )
        await self.button("Phù hợp").click()
        await self.check(
            "UI-02-score",
            "Tăng ít nhất" in await self.sidebar.inner_text(),
            await self.sidebar.inner_text(),
            False,
        )
        await self.button("Khôi phục mẫu ngành").click()
        await details.click()
        await self.button("Chọn mẫu").click()
        for key, label in [("point", "Chọn điểm"), ("polygon", "Vẽ vùng")]:
            await self.button(label).click()
            if key == "polygon":
                await self.page.mouse.click(910, 420)
            before = await self.page.locator(".gis-map-pick-pill").all_inner_texts()
            await self.button("Tính hòa vốn").click()
            await self.sidebar.get_by_text("Giả định kinh doanh", exact=True).wait_for()
            after = await self.page.locator(".gis-map-pick-pill").all_inner_texts()
            await self.check(
                "UI-03-" + key,
                bool(before) and not after,
                {"before": before, "after": after},
            )
            await self.button("Vị trí").click()
        await self.button("Tài chính").click()
        rent = self.sidebar.get_by_label(re.compile("Thuê/tháng"))
        for raw in ("25,5", "25.5"):
            await rent.fill("")
            await rent.press_sequentially(raw)
            await rent.press("Tab")
            text = await self.sidebar.inner_text()
            await self.check(
                "FIN-A-" + raw,
                "87 đơn/ngày" in text and "75,5 tr. đ" in text and "56,13 tr. đ" in text,
                {"typed": raw, "panel": text},
            )
        await self.button("Đặt lại").click()
        field = self.sidebar.get_by_label(re.compile("Giá trị đơn"))
        for i, ticket in enumerate(("45.000", "45000", "45 000")):
            await field.fill("")
            if i == 0:
                await field.press_sequentially(ticket)
            else:
                await self.page.keyboard.insert_text(ticket)
            await field.press("Tab")
            text = await self.sidebar.inner_text()
            await self.check(
                "FIN-B2-" + str(i + 1),
                "86 đơn/ngày" in text and "202,5 tr. đ" in text,
                {"typed": ticket, "parsed": await field.input_value(), "panel": text},
            )

        for bad in ("45.00", "0,5", "-45", "4.500.00"):
            await field.fill(bad)
            await field.press("Tab")
            await expect(self.sidebar.get_by_role("alert")).to_contain_text("Giá đơn")
        await self.check("FIN-B2-invalid", True, "Rejected four ambiguous or invalid prices")

        await field.fill("100.000")
        await self.sidebar.get_by_label(re.compile("Giá vốn")).fill("50")
        for rent, payroll, other, threshold in [(20.1, 25.3, 10100000, 37), (20.2, 25.4, 11400000, 38)]:
            await self.sidebar.get_by_label(re.compile("Thuê/tháng")).fill(str(rent))
            await self.sidebar.get_by_label(re.compile("Lương/tháng")).fill(str(payroll))
            for expense, orders in [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)]:
                await self.sidebar.get_by_label(re.compile("Khác/tháng")).fill(str((other + expense) / 1e6))
                await self.sidebar.get_by_label(re.compile("Đơn/ngày")).fill(str(threshold + orders))
                text = await self.sidebar.inner_text()
                await self.check(
                    f"FIN-B1-{threshold}-{expense}-{orders}",
                    f"{threshold + int(expense > 0)} đơn/ngày" in text
                    and ("Chưa hoàn vốn" in text) == (orders * 1500000 <= expense),
                    text,
                    False,
                )

    async def network(self):
        for fault, name, expectation in [
            ("offline", "NET-01", "Mất kết nối mạng"),
            ("auth", "NET-02", "Phiên đăng nhập đã hết hạn"),
            ("auth-tile", "NET-02-tile", "Phiên đăng nhập đã hết hạn"),
            ("server", "NET-02-server", "Thử lại"),
            ("ward", "NET-03", "Không tải được tên phường, xã"),
        ]:
            self.fault = fault
            pos = len(self.log)
            await self.start(offline=fault == "offline")
            try:
                await self.sidebar.get_by_text(expectation).first.wait_for(timeout=8000)
            except TimeoutError:
                # Preserve the actual error message and exercise the remaining cases.
                pass
            text = await self.sidebar.inner_text()
            ok = expectation in text
            if fault == "offline":
                ok &= all(row[0] != "list_h3_datasets" for row in self.log[pos:])
            if fault in ("auth", "auth-tile"):
                ok &= (
                    bool(await self.sidebar.locator("a[href^='/login']").count())
                    and "Chọn mẫu" not in text
                )
            if fault == "server":
                ok &= "Phiên đăng nhập" not in text
            if fault == "ward":
                ok &= await self.button("Thử lại địa giới").is_visible()
            await self.check(name, ok, text)
            self.fault = ""
            if fault in ("auth", "auth-tile"):
                continue
            if fault == "offline":
                await self.page.context.set_offline(False)
            else:
                retry = self.button(
                    "Thử lại địa giới" if fault == "ward" else "Thử lại"
                )
                if not await retry.is_visible():
                    continue
                await retry.click()
            await self.button("Chọn mẫu").wait_for(timeout=20000)
            await self.sidebar.get_by_text(re.compile("^Phường ")).first.wait_for()
            panel = await self.sidebar.inner_text()
            await self.check(
                name + "-recovery",
                expectation not in panel and "Phường" in panel and "Chọn mẫu" in panel,
                panel,
            )

    async def buffer(self):
        await self.start("Bán kính")
        await self.sidebar.get_by_text("Tâm khung", exact=True).first.click()
        await self.sidebar.get_by_text("Tổng điểm", exact=True).first.wait_for()
        text = await self.sidebar.inner_text()
        ok = (
            bool(re.search(r"Tổng điểm\s+38\b", text))
            and "Chưa ghi nhận điểm quan tâm" not in text
            and "phân nhóm" in text
        )
        await self.sidebar.get_by_text(
            "Tổng điểm", exact=True
        ).first.scroll_into_view_if_needed()
        await self.check("REG-B1", ok, text)
        switch = self.sidebar.get_by_text("Đổi điểm", exact=True).first
        await switch.scroll_into_view_if_needed()
        rect = await switch.evaluate(
            """el=>[el,el.closest('button')].map(n=>[n.clientWidth,n.scrollWidth])"""
        )
        await self.check(
            "REG-B3",
            all(not client or scroll <= client + 1 for client, scroll in rect),
            rect,
        )
        await self.sidebar.get_by_text("Đa vành đai", exact=True).first.click()
        await self.sidebar.get_by_text("Điểm POI", exact=True).first.wait_for()
        async with self.page.expect_download() as download:
            await self.button("Xuất CSV").click()
        file = self.folder / "rings.csv"
        await (await download.value).save_as(file)
        rows = list(csv.reader(file.read_text(encoding="utf-8-sig").splitlines()))[2:]
        text = await self.sidebar.inner_text()
        expected = 38 / 3
        ui = text.count(f"{expected:.1f}".replace(".", ",") + " / km²") == 3
        export = len(rows) == 3 and all(
            abs(float(row[8]) - expected) < 0.005 for row in rows
        )
        await self.check("REG-B2", ui and export, {"panel": text, "rows": rows})

    async def screen(self):
        await self.start()
        await self.ready()
        for w, h in [
            (1920, 1080),
            (1440, 900),
            (1366, 768),
            (1280, 720),
            (1024, 768),
            (768, 1024),
            (390, 844),
            (360, 800),
        ]:
            await self.page.set_viewport_size({"width": w, "height": h})
            await self.page.wait_for_timeout(350)
            if w <= 990:
                await self.page.locator(
                    'button[aria-controls="gis-sidebar"]:visible'
                ).last.tap()
                await self.page.wait_for_timeout(350)
            await self.button("Vị trí").tap()
            await self.button("Vị trí").evaluate("e=>e.scrollIntoView({block:'start'})")
            metrics = await self.sidebar.evaluate("""panel=>({
                bodyWidth:document.body.scrollWidth, width:panel.clientWidth,
                overflow:[...panel.querySelectorAll('button,select')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.innerText)
                })""")
            await self.check(
                f"screen-{w}",
                metrics["bodyWidth"] == w and not metrics["overflow"],
                metrics,
            )
            end = self.sidebar.get_by_text("Cách tính và giới hạn", exact=True)
            await end.tap()
            await end.tap()
            await self.button("Tài chính").tap()
            await self.check(
                f"finance-{w}",
                "86 đơn/ngày" in await self.sidebar.inner_text(),
                await self.sidebar.inner_text(),
            )
            await self.button("Vị trí").tap()
            if w <= 390:
                await self.button("Vẽ vùng").tap()
                await self.page.wait_for_timeout(400)
                for x, y in [(80, 350), (280, 320), (160, 520)]:
                    await self.page.touchscreen.tap(x, y)
                finish = self.page.get_by_text("Hoàn tất", exact=True).first
                await self.check(
                    f"touch-{w}",
                    await finish.is_enabled(),
                    await self.page.locator(".gis-map-pick-pill").all_inner_texts(),
                )
                await finish.tap()
                await self.button("Bỏ vùng").tap()

    async def stress(self):
        cdp = await self.page.context.new_cdp_session(self.page)
        await cdp.send("Performance.enable")

        async def metrics(name):
            await cdp.send("HeapProfiler.collectGarbage")
            self.results["metrics"][name] = {
                item["name"]: item["value"]
                for item in (await cdp.send("Performance.getMetrics"))["metrics"]
                if item["name"]
                in [
                    "Timestamp",
                    "JSEventListeners",
                    "Nodes",
                    "JSHeapUsedSize",
                    "TaskDuration",
                    "ScriptDuration",
                    "LayoutCount",
                ]
            }

        await self.start()
        await self.ready()
        await metrics("start")
        for action, n in [
            ("industry", 30),
            ("weights", 100),
            ("points", 30),
            ("polygon", 20),
            ("change", 30),
            ("toggle", 12),
            ("zoom", 10),
        ]:
            times = []
            values = []
            details = self.sidebar.get_by_text("Tiêu chí và bộ lọc", exact=True)
            if action == "weights":
                await details.click()
            for i in range(n):
                start = time.perf_counter()
                if action == "industry":
                    field = self.sidebar.locator("select").first
                    await field.select_option(
                        ["retail", "health", "education", "finance", "fnb"][i % 5]
                    )
                    result = [
                        await field.input_value(),
                        await self.sidebar.locator("strong").first.inner_text(),
                    ]
                elif action == "weights":
                    field = self.sidebar.get_by_role("slider").first
                    await field.press("ArrowRight" if i < 50 else "ArrowLeft")
                    result = int(await field.input_value())
                elif action == "points":
                    await self.button("Chọn điểm").click()
                    await self.page.mouse.click(950 + i * 3, 415 + i % 7 * 5)
                    await self.button("Bỏ điểm").wait_for()
                    result = re.search(
                        r"\d{2}\.\d{4}, \d{3}\.\d{4}", await self.sidebar.inner_text()
                    )[0]
                elif action == "polygon":
                    await self.button("Vẽ vùng").click()
                    for x, y in [(820 + i, 340), (1090, 390), (958, 510)]:
                        await self.page.mouse.click(x, y)
                    await self.page.get_by_text("Hoàn tất", exact=True).click()
                    await self.button("Bỏ vùng").wait_for()
                    result = "Vùng 3 đỉnh" in await self.sidebar.inner_text()
                    await self.button("Bỏ vùng").click()
                elif action == "change":
                    await self.rail("Bán kính" if i % 2 == 0 else "Mặt bằng").click()
                    result = await self.page.locator("#gis-main").get_attribute(
                        "data-left-tab"
                    )
                elif action == "toggle":
                    await self.page.keyboard.press("[")
                    result = await self.page.locator("#gis-main").get_attribute(
                        "data-left-open"
                    )
                else:
                    await self.page.mouse.move(900, 400)
                    await self.page.mouse.wheel(0, (-1) ** i * 260)
                    await self.page.mouse.down()
                    await self.page.mouse.move(930 if i % 2 else 870, 400, steps=3)
                    await self.page.mouse.up()
                    result = await self.page.locator("canvas").count()
                await self.page.evaluate(
                    "()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(1))))"
                )
                times.append(round((time.perf_counter() - start) * 1000))
                values.append(result)
            if action == "weights":
                await details.click()
            if action == "points":
                await self.button("Bỏ điểm").click()
            await metrics(action)
            ok = all(values)
            if action == "industry":
                ok = (
                    values == values[:5] * 6 and len(set(row[0] for row in values)) == 5
                )
            if action == "weights":
                ok = values == [*range(26, 76), *range(74, 24, -1)]
            if action == "points":
                ok = len(set(values)) == 30
            if action in ("change", "toggle"):
                ok = len(set(values)) == 2 and values == values[:2] * (n // 2)
            await self.check(
                action,
                ok,
                {
                    "values": values,
                    "ms": times,
                    "median": statistics.median(times),
                    "p95": sorted(times)[(95 * n - 1) // 100],
                },
                False,
            )
        total = sum(1 for row in self.log if row[1] == "h3")
        await self.check("cache", total == 4, total)


async def run(args):
    cache = json.loads(
        args.cache.read_bytes()
        if args.cache
        else subprocess.check_output(
            ["node", str(Path(__file__).with_name("market-fixture.cjs"))]
        )
    )
    if args.income:
        cache["income"] = json.loads(args.income.read_bytes())
    if "income" not in cache:
        raise ValueError("Supply the ward income GeoJSON with --income for older snapshots")
    args.out.mkdir(exist_ok=True, parents=True)
    failed = []
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(
            executable_path=args.chromium, args=["--enable-unsafe-swiftshader"]
        )
        for mode in args.only or (MODES if args.stress else MODES[:-1]):
            page = await browser.new_page(
                viewport=DESKTOP,
                has_touch=mode == "screen",
                locale="vi-VN",
                service_workers="block",
            )
            page.set_default_timeout(12000)
            session = Session(page, cache, args.url, args.out, mode)
            session.results["browser"] = browser.version
            session.results["source"] = "snapshot" if args.cache else "synthetic"
            await page.route("**/*", session.route)
            page.on(
                "pageerror",
                lambda error: session.results["exceptions"].append(
                    "mock hydration"
                    if "#418" in str(error)
                    else re.sub(
                        r"https?://\S+|[\w.-]{35,}", "[redacted]", str(error)[:180]
                    )
                ),
            )
            try:
                await getattr(session, mode)()
            except Exception as error:
                session.gate.set()
                failed.append(mode)
                summary = re.sub(
                    r"https?://\S+|[\w.-]{40,}", "[redacted]", str(error)[:320]
                )
                session.record("exception", summary)
                print(mode, summary, flush=True)
                await page.screenshot(
                    path=args.out / (mode + "-error.png"), timeout=20000
                )
            finally:
                session.gate.set()
                session.save()
                failed.extend(
                    name
                    for name, item in session.results["checks"].items()
                    if item["status"] != "PASS"
                )
                if any(
                    msg != "mock hydration" for msg in session.results["exceptions"]
                ):
                    failed.append(mode + "-javascript")
                await page.context.close()
        await browser.close()
    if failed:
        raise SystemExit("Review: " + ", ".join(failed))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--income", type=Path)
    parser.add_argument("--out", type=Path, default=RESULTS)
    parser.add_argument("--url", default="http://127.0.0.1:3211/map")
    parser.add_argument(
        "--chromium", default=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
    )
    parser.add_argument("--only", choices=MODES, nargs="+")
    parser.add_argument("--stress", action="store_true")
    options = parser.parse_args()
    if urlparse(options.url).hostname not in {"127.0.0.1", "localhost"}:
        parser.error("Local app only")
    asyncio.run(run(options))

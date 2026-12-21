"""Export map periods and geodesic denominators from the same Cloud ward versions as the layer."""

import json

from etl.db_env import REPO_ROOT, query_linked_rows


def main():
    rows = query_linked_rows("""
        select u.id, round((extensions.st_area(u.geom::extensions.geography) / 1e6)::numeric, 8) as km2,
               d.source, array_agg(distinct d.period_start order by d.period_start desc) as periods
        from public.admin_units u join public.demographics_timeseries d on d.admin_unit_id = u.id
        where u.parent_id = 'bfbb83d3-4861-5483-b844-2f49b301b48b' and u.level = 'commune'
          and d.source like 'Mô hình ước lượng khu vực nhỏ (SAE)%'
        group by u.id, d.source order by u.id
    """)
    areas = {row["id"]: float(row["km2"]) for row in rows}
    if len(areas) != 126 or min(areas.values()) <= 0 or len({r["source"] for r in rows}) != 1:
        raise ValueError("Check the current Hanoi boundary and source")
    periods = rows[0]["periods"]
    if any(row["periods"] != periods for row in rows) or len({p[:4] for p in periods}) != len(periods):
        raise ValueError("Expected one shared period per year for all Hanoi wards")
    payload = {"periods": periods, "source": rows[0]["source"], "areasKm2": areas}
    path = REPO_ROOT / "frontend/src/features/demographics/hanoi-wards.json"
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(len(areas), sum(areas.values()), periods)


if __name__ == "__main__":
    main()

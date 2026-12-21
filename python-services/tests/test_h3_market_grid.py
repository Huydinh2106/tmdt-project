"""Offline income join tests. All reads are served by local fixtures."""
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from shapely.geometry import MultiPolygon, box

from etl import h3_market_grid as grid


class IncomeBoundaryTests(unittest.TestCase):
    def test_database_and_cli_use_the_same_geometry_and_reject_missing_wards(self):
        shape = MultiPolygon([box(105.73, 21.03, 105.74, 21.04)])
        ward = "a0000000-0000-4000-8000-000000000001"
        conn = MagicMock()
        cursor = conn.cursor.return_value.__enter__.return_value
        cursor.fetchall.return_value = [(ward, memoryview(shape.wkb))]
        self.assertEqual(grid.income_boundaries([ward], conn), {ward: shape})
        with patch.object(grid, "query_linked_rows", return_value=[{"uid": ward, "wkb": shape.wkb_hex}]):
            self.assertEqual(grid.income_boundaries([ward]), {ward: shape})
        with patch.object(grid, "query_linked_rows", return_value=[]), self.assertRaises(ValueError):
            grid.income_boundaries([ward])

    def test_published_polygon_overrides_raw_polygon_at_xuan_phuong(self):
        inside = MultiPolygon([box(105.73, 21.03, 105.74, 21.04)])
        outside = MultiPolygon([box(105.70, 21.03, 105.73, 21.04)])
        wards = [SimpleNamespace(province_code="01", id=uid, geom=g)
                 for uid, g in [("son-dong", inside), ("xuan-phuong", outside)]]
        with patch.multiple(
            grid,
            H3_COMPACT_RESOLUTIONS=(8,),
            H3_ZERO_FILL_RESOLUTIONS=(),
            load_metro_units=lambda _: ({"01": inside}, wards),
            read_hanoi_ward_income=lambda: {"son-dong": 6678000, "xuan-phuong": 10165000},
            ensure_worldpop_hanoi_crop=lambda *args, **kwargs: None,
            integrate_worldpop_onto_cells=lambda *args: {},
        ):
            rows, _ = grid.build_compact_h3_cells(
                [(21.037169976575665, 105.73460876700649, "finance")], ("01",),
                offline=True, boundaries={"son-dong": outside, "xuan-phuong": inside},
            )
        self.assertEqual(rows[0][0], "884143693bfffff")
        self.assertEqual(rows[0][3]["incomeEst"], 10165000)

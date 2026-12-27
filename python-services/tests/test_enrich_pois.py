"""Offline checks for the named trade extension and additive H3 imports."""

import datetime as dt
import unittest
from unittest.mock import patch

from shapely import box

from etl import enrich_pois as enrich
from etl import hanoi_transport as transport
from etl.site_tags import cached_transport, transport_type
from etl.taxonomy import SECTOR_ORDER, TRADE_TAGS, classify_osm_poi


class TradeTests(unittest.TestCase):
    def test_separate_infrastructure_from_businesses(self):
        for extra, expected in [
            ({"highway": "bus_stop", "tourism": "hotel"}, "Điểm dừng xe buýt"),
            ({"railway": "station", "station": "subway"}, "Ga metro"),
            ({"amenity": "vending_machine", "vending": "battery_swap"}, "Tủ đổi pin"),
            ({"leisure": "marina"}, "Bến du thuyền"),
        ]:
            self.assertEqual(transport_type(extra), expected)
            self.assertIsNone(classify_osm_poi("ABC", {"name": "ABC", **extra}))
        self.assertTrue(cached_transport({"attributes": {"osm_id": "node/7162770672"}}))
        self.assertIsNone(classify_osm_poi("Nhà riêng", {"name": "Nhà riêng", "landuse": "residential"}))
        self.assertEqual(classify_osm_poi("Sân ABC", {"name": "Sân ABC", "leisure": "pitch", "sport": "pickleball"}),
                         ("anchor", "Sân pickleball"))

    def test_transport_visibility_and_stop_codes(self):
        boundary = box(105.7, 21, 105.9, 21.2)
        def stop(idx, x=105.8, **tags):
            return f"node/{idx}", x, 21.1, {"name": "Bến A", "highway": "bus_stop", **tags}
        objects = [stop(1), stop(2), stop(3, ref="AB"), stop(4, 105.8001), stop(5, proposed="yes"),
                   stop(6, access="private"), stop(7, 105.99), stop(8, railway="construction")]
        points = transport.prepare(objects, [{"ref": "node/6"}], {"ward": boundary}, boundary)
        self.assertEqual({p["ref"] for p in points if p["published"]}, {"node/1", "node/3", "node/4"})
        self.assertEqual([p["ref"] for p in points if not p["published"]], ["node/6"])
        with self.assertRaises(ValueError):
            transport.prepare([], [{"ref": "node/1"}], {"ward": boundary}, boundary)

    def test_explicit_trade_tags_and_priority(self):
        for key, rules in TRADE_TAGS.items():
            for value, (sector, label) in rules.items():
                with self.subTest(tag=(key, value)):
                    self.assertIn(sector, SECTOR_ORDER)
                    self.assertEqual(classify_osm_poi("ABC", {"name": "ABC", key: value}), (sector, label))
        self.assertEqual(classify_osm_poi("Spa ABC", {"name": "Spa ABC", "shop": "hairdresser"}),
                         ("health", "Spa & Thẩm mỹ"))
        self.assertEqual(classify_osm_poi("ABC", {"name": "ABC", "shop": "books", "amenity": "school"}),
                         ("education", "Trường học"))

    def test_no_guessing_or_inactive_sites(self):
        for extra in ({"access": "private"}, {"disused": "yes"}, {"construction": "yes"},
                      {"public_transport": "platform"}, {"highway": "bus_stop"}):
            self.assertIsNone(classify_osm_poi("ABC", {"name": "ABC", "shop": "books", **extra}))
        self.assertIsNone(classify_osm_poi("Nhà sách ABC", {"name": "Nhà sách ABC"}))
        self.assertIsNone(classify_osm_poi("ABC", {"brand": "ABC", "shop": "books"}))
        self.assertIsNone(classify_osm_poi("Nhà riêng", {"name": "Nhà riêng", "shop": "books"}))

    def test_published_boundaries_and_cross_ward_duplicates(self):
        boundaries = {"west": box(105.7, 21, 105.8, 21.2), "east": box(105.8, 21, 105.9, 21.2)}

        def feature(x, ref, name):
            return {"geometry": {"coordinates": [x, 21.1]},
                    "properties": {"name": name, "sector": "retail", "category": "Giặt là",
                                   "attributes": {"osm_tag": "shop=laundry", "province_code": "01",
                                                  "osm_id": ref}}}

        features = [feature(105.7999, "node/1", "Giặt Là A"), feature(105.8001, "way/2", "Giat-la A"),
                    feature(105.81, "node/3", "Giặt Là A"), feature(105.8, "node/4", "Bên ranh giới")]
        rows = list(enrich.candidates(features, boundaries))
        self.assertEqual([(r["ref"], r["uid"]) for r in rows], [("node/1", "west"), ("node/3", "east")])
        with patch.object(enrich, "query_linked_rows", return_value=[{"ref": "node/1"}]):
            self.assertEqual(enrich.existing_refs(rows), {"node/1"})

    def test_grid_rounding_and_incomplete_delta(self):
        self.assertEqual(enrich.grid_coordinate(105.1234565), 105.123457)
        with self.assertRaises(ValueError):
            enrich.transaction([{"sector": "anchor"}], [], dt.date(2026, 12, 13))

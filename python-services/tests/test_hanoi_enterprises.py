import json
import unittest

from etl.hanoi_enterprises import OUTPUT, classify


class HanoiEnterpriseTests(unittest.TestCase):
    def test_company_name_does_not_turn_a_bus_stop_into_a_site(self):
        row = {"name": "Công ty May 10", "tags": {"public_transport": "platform"}}
        self.assertIsNone(classify(row))
        row["tags"] = {"highway": "bus_stop"}
        self.assertIsNone(classify(row))
        row["tags"] = {"office": "company"}
        self.assertEqual(classify(row), "Văn phòng")

    def test_snapshot_geometry_and_provenance(self):
        data = json.loads(OUTPUT.read_text(encoding="utf-8"))
        self.assertEqual(data["type"], "FeatureCollection")
        self.assertEqual(data["license"], "ODbL 1.0")
        self.assertTrue(data["features"])
        refs, sites = set(), set()
        for feature in data["features"]:
            ref = feature["id"]
            properties = feature["properties"]
            self.assertRegex(ref, r"^(node|way|relation)/\d+$")
            self.assertNotIn(ref, refs)
            refs.add(ref)
            self.assertEqual(properties["asOf"], data["asOf"])
            self.assertTrue(properties["adminUnitId"] and properties["adminUnitName"])
            method = "node" if ref.startswith("node/") else "point_on_surface"
            self.assertEqual(properties["locationMethod"], method)
            self.assertEqual(feature["geometry"]["type"], "Point")
            lng, lat = feature["geometry"]["coordinates"]
            self.assertTrue(105.27 <= lng <= 106.09 and 20.53 <= lat <= 21.42)
            site = (properties["name"].casefold(), lng, lat)
            self.assertNotIn(site, sites)
            sites.add(site)

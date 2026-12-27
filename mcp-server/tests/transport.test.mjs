import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { summarizeTransport, transportInput } from "../dist/transport.js";

const args = z.object(transportInput);
const collection = {
  type: "FeatureCollection",
  features: [105.801, 105.8, 105.81].map((lng, index) => ({
    id: `node/${index}`,
    geometry: { type: "Point", coordinates: [lng, 21] },
    properties: {
      name: "Đường A", category: "Điểm dừng xe buýt", stopRef: `HN${index}`,
      asOf: "2026-12-12", adminUnitId: "31000000-0000-4000-8000-000000000001", adminUnitName: "Phường A",
    },
  })),
};

test("counts all nearby matches before limiting, nearest first", () => {
  const result = summarizeTransport(collection, args.parse({
    query: "duong", near: { lng: 105.8, lat: 21, radiusMeters: 150 }, limit: 1,
  }));
  assert.equal(result.total, 2);
  assert.equal(result.byCategory["Điểm dừng xe buýt"], 2);
  assert.equal(result.points.length, 1);
  assert.equal(result.points[0].distanceMeters, 0);
  assert.equal(result.points[0].stopRef, "HN1");
});

test("matches stop codes and validates coordinate order", () => {
  assert.equal(summarizeTransport(collection, args.parse({ query: "hn2" })).total, 1);
  assert.equal(summarizeTransport(collection, args.parse({ query: "hn4" })).total, 0);
  assert.throws(() => args.parse({ near: { lat: 105.8, lng: 21, radiusMeters: 100 } }));
  assert.throws(() => summarizeTransport({ type: "FeatureCollection", features: [{}] }, args.parse({})));
});

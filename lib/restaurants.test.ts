import { expect, test } from "vitest";
import { sortRestaurants } from "./restaurants";

const place = (name: string, rating: string, priceRange: string, lat?: number, lng?: number) => ({ name, rating, priceRange, lat, lng, area: "", zomatoUrl: "", swiggyUrl: "" });
const list = [place("No position", "4.9", "₹₹₹"), place("Far", "4.1", "₹", 28.9, 77.2), place("No position 2", "", "₹₹"), place("Near", "4.5", "₹₹", 28.61, 77.2)];
const names = (sort: Parameters<typeof sortRestaurants>[1]) => sortRestaurants(list, sort, { lat: 28.6, lng: 77.2 }).map((r) => r.name);

test("sorts a copy, with unknown positions last by distance", () => {
  expect(names("distance")).toEqual(["Near", "Far", "No position", "No position 2"]);
  expect(names("rating")[0]).toBe("No position");
  expect(names("price")[0]).toBe("Far");
  expect(names("rank")).toEqual(list.map((r) => r.name));
});

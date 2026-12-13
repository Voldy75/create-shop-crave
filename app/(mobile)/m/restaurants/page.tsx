"use client";

import { useRouter } from "next/navigation";
import { startChatHandoff } from "@/lib/chat-handoff";
import { useEffect, useState } from "react";
import { ArrowLeft, Heart, List, MapPin as PinIcon, Navigation, Car, Footprints, ExternalLink } from "lucide-react";
import { getActiveRestaurants } from "@/lib/mobile-handoff";
import { foodImage } from "@/lib/food-images";
import RestaurantMap, { type MapPin } from "@/components/mobile/RestaurantMap";
import { CarrotRating } from "@/components/mobile/CarrotRating";
import { Sheet } from "@/components/mobile/Sheet";
import { BoBowl, Carrot } from "@/components/mascots";
import { useUser } from "@/app/context/UserContext";
import { usePartners } from "@/lib/feature-flags";
import {
  buildGoogleMapsDirectionsLink,
  buildUberDeepLink,
  buildOlaDeepLink,
  buildSwiggyOrderLink,
  buildZomatoOrderLink,
  buildDineoutLink,
} from "@/lib/deeplinks";
import { getFavorites, removeFavorite, saveFavorite, type FavoriteItem } from "@/lib/storage";
import { RESTAURANT_SORTS, formatDistance, haversineKm, ratingNumber, sortRestaurants, type RestaurantSort } from "@/lib/restaurants";
import type { Restaurant, RestaurantSuggestion } from "@/lib/types";

/**
 * meshi Restaurants — built to the Flow 2 "Restaurants" artboard.
 *
 * Map-first: search + filter chips floating over the map, numbered teardrop
 * pins, and ONE detail card pinned to the bottom for the selected spot —
 * replacing the horizontal carousel of cards the previous version used.
 * Tapping a pin swaps the card.
 *
 * The artboard's illustrated map is its stand-in for live tiles; we keep the
 * real map, restyled to the meshi palette. See components/mobile/RestaurantMap.
 *
 * The artboard's "Open now" chip is left out: nothing tells us opening hours.
 * The list button reaches every match, including places with no map position.
 *
 * Deeplinks: Directions, Uber, Ola, Swiggy, Zomato. The "Go there" mode is
 * artboard 7h (dine-in) folded into this card rather than given its own
 * route — 7h's header, rating row and distance badge are all already here,
 * and a second screen would have duplicated the selection state.
 */

const FILTERS = [
  { label: "Up to ₹₹", keep: (r: Restaurant) => r.priceRange.length > 0 && r.priceRange.length <= 2 },
  { label: "4+", keep: (r: Restaurant) => ratingNumber(r.rating) >= 4 },
];

/**
 * Rough drive/walk minutes from straight-line distance.
 *
 * Artboard 7h shows "12 min drive / 28 min walk" next to per-ride FARES and
 * pickup ETAs. The fares and pickup times are NOT built and should not be:
 * they need a rides API we do not call, and inventing them on the screen a
 * user is deciding from is exactly the fabricated-data trap the recipe
 * carrot rating and the 4f stepper were both held back over.
 *
 * These two numbers are different — they are derived from the real distance
 * between the user and the restaurant, and are labelled "approx" because a
 * straight line is not a road. 25 km/h is a conservative urban driving
 * average; 4.8 km/h is a normal walking pace.
 */
function travelEstimate(km: number): { drive: number; walk: number } {
  return {
    drive: Math.max(1, Math.round((km / 25) * 60)),
    walk: Math.max(1, Math.round((km / 4.8) * 60)),
  };
}

export default function MobileRestaurants() {
  const router = useRouter();
  const { location } = useUser();
  const partners = usePartners();
  const [sugg, setSugg] = useState<RestaurantSuggestion | null>(null);
  const [active, setActive] = useState(1);
  const [filters, setFilters] = useState<string[]>([]);
  const [sort, setSort] = useState<RestaurantSort>("rank");
  const [listOpen, setListOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState<FavoriteItem[]>([]);
  const [mode, setMode] = useState<"go" | "order">("go");

  useEffect(() => {
    // Browser storage, read after mount: it cannot run on the server.
    /* eslint-disable react-hooks/set-state-in-effect */
    setSugg(getActiveRestaurants());
    setSaved(getFavorites().filter((f) => f.type === "restaurant"));
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  if (!hydrated) return <div style={{ minHeight: "100dvh", background: "var(--m-cream)" }} />;

  if (!sugg?.restaurants?.length) {
    return (
      <div className="vstack" style={{ minHeight: "100dvh", background: "var(--m-cream)", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
        <BoBowl width={72} height={72} />
        <span className="t-h1">No places to show yet</span>
        <span className="t-body-soft" style={{ maxWidth: 270 }}>Ask Bo for somewhere to eat and his matches open here on the map.</span>
        <button className="pill-primary" style={{ padding: "0 22px" }} onClick={() => router.push(startChatHandoff("/m/chat", "Find good places to eat near me"))}>Ask Bo</button>
        <button className="pill-secondary" style={{ padding: "0 22px" }} onClick={() => router.back()}>Back</button>
      </div>
    );
  }

  const list = sortRestaurants(sugg.restaurants, sort, location).filter((r) =>
    FILTERS.every((f) => !filters.includes(f.label) || f.keep(r)),
  );
  const pins: MapPin[] = list
    .map((r, i) =>
      typeof r.lat === "number" && typeof r.lng === "number"
        ? { lat: r.lat, lng: r.lng, label: i + 1, title: r.name }
        : null,
    )
    .filter((p): p is MapPin => p !== null);

  const dish = sugg.dishName ?? sugg.query;
  const selected = list[active - 1] ?? list[0];

  const hasCoords = typeof selected?.lat === "number" && typeof selected?.lng === "number";
  const dirHref =
    hasCoords && location
      ? buildGoogleMapsDirectionsLink(location, { lat: selected.lat!, lng: selected.lng! })
      : `https://www.google.com/maps/search/${encodeURIComponent(selected?.name ?? "")}`;
  // Uber needs only the destination: without our location it uses the phone's
  // GPS for pickup (pickup=my_location, lib/deeplinks).
  const uberHref = hasCoords
    ? buildUberDeepLink(location, { lat: selected.lat!, lng: selected.lng! }, selected.name, selected.area)
    : "https://m.uber.com/";
  const olaHref =
    hasCoords && location
      ? buildOlaDeepLink(location, { lat: selected.lat!, lng: selected.lng! }, selected.name)
      : "https://book.olacabs.com/";
  // Needs BOTH ends to be real — without the user's location there is no
  // distance to derive, and a guess here would be worse than no chip.
  const travel =
    hasCoords && location
      ? travelEstimate(haversineKm(location, { lat: selected.lat!, lng: selected.lng! }))
      : null;
  const swiggyHref = selected?.swiggyUrl || buildSwiggyOrderLink(dish, location?.lat, location?.lng);
  const zomatoHref = selected?.zomatoUrl || buildZomatoOrderLink(dish, selected?.area);

  // The order changes under the numbered pins, so go back to the first one.
  const toggleFilter = (f: string) => {
    setFilters((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
    setActive(1);
  };
  const changeSort = (s: RestaurantSort) => { setSort(s); setActive(1); };

  const favorite = saved.find((f) => f.data.name === selected?.name);
  const toggleSaved = () => {
    if (favorite) removeFavorite(favorite.id);
    else saveFavorite("restaurant", selected);
    setSaved(getFavorites().filter((f) => f.type === "restaurant"));
  };

  return (
    <div className="bleed-top" style={{ minHeight: "100dvh", background: "var(--m-cream)", position: "relative", overflow: "hidden" }}>
      <RestaurantMap pins={pins} center={location} activeLabel={active} onSelect={setActive} />

      {/* Search + filters, floating over the map */}
      <div
        className="vstack"
        style={{
          position: "absolute",
          top: "calc(env(safe-area-inset-top, 12px) + 8px)",
          left: 16, right: 16, zIndex: 3, gap: 10,
        }}
      >
        <div className="hstack">
          <button className="icon-btn" onClick={() => router.back()} aria-label="Back">
            <ArrowLeft width={20} height={20} />
          </button>
          <button className="input grow" onClick={() => setListOpen(true)} aria-label={`Show the list, ${list.length} places`} style={{ height: 44, boxShadow: "var(--m-shadow)", marginLeft: 10, border: "none", textAlign: "left", minWidth: 0 }}>
            <List width={18} height={18} style={{ color: "var(--m-ink-soft)", flex: "none" }} />
            <span
              className="grow"
              style={{ color: "var(--m-ink)", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
            >
              {dish === selected?.name ? dish : `${dish} near me`}
            </span>
            <span className="t-cap" style={{ flex: "none" }}>{list.length}</span>
          </button>
        </div>

        {sugg.restaurants.length > 1 && (
          <div className="hstack hscroll" style={{ gap: 8 }}>
            {FILTERS.map(({ label }) => (
              <button
                key={label}
                className={`chip ${filters.includes(label) ? "chip-active" : ""}`}
                style={{ flex: "none" }}
                onClick={() => toggleFilter(label)}
                aria-pressed={filters.includes(label)}
              >
                {label}
                {label === "4+" && <Carrot width={15} height={15} />}
              </button>
            ))}
            {RESTAURANT_SORTS.filter((s) => !s.needsLocation || location).map((s) => (
              <button key={s.key} className={`chip ${sort === s.key ? "chip-active" : ""}`} style={{ flex: "none" }} onClick={() => changeSort(s.key)} aria-pressed={sort === s.key}>
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!selected && (
        <div className="card vstack" role="status" style={{ position: "absolute", bottom: 24, left: 16, right: 16, zIndex: 3, padding: 16, gap: 10 }}>
          <span className="t-h2">None of the {sugg.restaurants.length} places fit those filters</span>
          <button className="pill-secondary pill-sm" onClick={() => setFilters([])}>Clear filters</button>
        </div>
      )}

      {/* Selected spot — one card, per the artboard */}
      {selected && (
        <div className="card" style={{ position: "absolute", bottom: 24, left: 16, right: 16, zIndex: 3 }}>
          <div className="vstack" style={{ padding: 14, gap: 10 }}>
            <div className="hstack" style={{ gap: 12 }}>
              <div
                className="imgfill"
                style={{
                  width: 56, height: 56, borderRadius: 14, position: "relative", flex: "none",
                  backgroundImage: `url('${foodImage(dish) || foodImage(selected.cuisine) || ""}')`,
                }}
              >
                <span
                  style={{
                    position: "absolute", top: -7, left: -7, width: 24, height: 24,
                    borderRadius: "50%", background: "var(--m-burnt)", color: "var(--m-on-deep)",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    font: "800 13px var(--m-font-display)", boxShadow: "0 0 0 2.5px var(--m-card)",
                  }}
                >
                  {active}
                </span>
              </div>

              <div className="vstack grow" style={{ gap: 3, minWidth: 0 }}>
                <span className="t-h2" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {selected.name}
                </span>
                <div className="hstack" style={{ gap: 6 }}>
                  {ratingNumber(selected.rating) > 0 ? (
                    <>
                      <CarrotRating value={Math.round(ratingNumber(selected.rating))} size={15} />
                      <span className="t-cap" style={{ color: "var(--m-ink)" }}>{selected.rating}</span>
                    </>
                  ) : (
                    <span className="t-cap">No rating</span>
                  )}
                </div>
              </div>

              <button
                onClick={toggleSaved}
                aria-label={favorite ? `Remove ${selected.name} from saved` : `Save ${selected.name}`}
                aria-pressed={Boolean(favorite)}
                className="icon-btn"
                style={{ flex: "none", boxShadow: "none", background: "none", color: favorite ? "var(--text-red)" : "var(--m-ink-soft)" }}
              >
                <Heart width={20} height={20} fill={favorite ? "currentColor" : "none"} />
              </button>
              <a
                className="pill-primary pill-sm"
                style={{ flex: "none" }}
                href={mode === "go" ? uberHref : swiggyHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {mode === "go" ? "Ride" : "Order"}
              </a>
            </div>

            <div className="hstack" style={{ gap: 6, flexWrap: "wrap" }}>
              <span className="chip chip-tag" style={{ background: "var(--m-tint-peach)", color: "var(--text-burnt)", height: 26 }}>
                {selected.priceRange}
              </span>
              <span className="chip chip-tag" style={{ background: "var(--m-tint-green)", color: "var(--figure-accent)", height: 26, gap: 4 }}>
                <PinIcon width={12} height={12} />
                {selected.area}
              </span>
              {selected.cuisine && (
                <span className="chip chip-tag" style={{ height: 26, background: "var(--m-cream-2)", color: "var(--m-ink-soft)" }}>
                  {selected.cuisine}
                </span>
              )}
            </div>

            {/* 7h's drive/walk readout. "approx" is load-bearing — this is a
                straight-line estimate, not a routed one. */}
            {mode === "go" && travel && (
              <div className="hstack" style={{ gap: 6, flexWrap: "wrap" }}>
                <span className="chip chip-tag" style={{ height: 26, gap: 4, background: "var(--m-card)", color: "var(--m-ink)" }}>
                  <Car width={12} height={12} />
                  ~{travel.drive} min drive
                </span>
                <span className="chip chip-tag" style={{ height: 26, gap: 4, background: "var(--m-card)", color: "var(--m-ink-soft)" }}>
                  <Footprints width={12} height={12} />
                  ~{travel.walk} min walk
                </span>
                <span className="t-micro" style={{ alignSelf: "center" }}>approx</span>
              </div>
            )}

            {/* Go there / Order in — decides what the primary action and the
                secondary links below do. */}
            <div className="hstack" style={{ gap: 6 }}>
              {mode === "go" ? (
                <>
                  <a className="pill-secondary pill-sm" style={{ flex: 1 }} href={dirHref} target="_blank" rel="noopener noreferrer">
                    <Navigation width={14} height={14} />
                    Directions
                  </a>
                  {/* Ola sits beside Uber because 7h offers a CHOICE of ride.
                      buildOlaDeepLink already existed and only the web tree
                      consumed it — this screen shipped Uber-only by omission,
                      not by decision. */}
                  <a className="pill-secondary pill-sm" style={{ flex: 1 }} href={olaHref} target="_blank" rel="noopener noreferrer">
                    <Car width={14} height={14} />
                    Ola
                  </a>
                  <button className="pill-secondary pill-sm" style={{ flex: 1 }} onClick={() => setMode("order")}>
                    Order in
                  </button>
                </>
              ) : (
                <>
                  {partners.zomato && (
                    <a className="pill-secondary pill-sm" style={{ flex: 1 }} href={zomatoHref} target="_blank" rel="noopener noreferrer">
                      Zomato
                      <ExternalLink width={12} height={12} />
                    </a>
                  )}
                  <button className="pill-secondary pill-sm" style={{ flex: 1 }} onClick={() => setMode("go")}>
                    <Navigation width={14} height={14} />
                    Go there
                  </button>
                </>
              )}
            </div>

            {/* Dining in = Swiggy Dineout. The link opens Dineout's table
                listing (it has no per-restaurant URL we can build); booking
                THIS restaurant goes through Bo and the Dineout MCP. */}
            {mode === "go" && (
              <div className="hstack" style={{ gap: 6 }}>
                <a className="pill-secondary pill-sm" style={{ flex: 1 }} href={buildDineoutLink()} target="_blank" rel="noopener noreferrer">
                  Dineout tables
                  <ExternalLink width={12} height={12} />
                </a>
                <button
                  className="pill-secondary pill-sm"
                  style={{ flex: 1 }}
                  onClick={() =>
                    router.push(
                      startChatHandoff("/m/chat", `Book a table on Dineout at ${selected.name}${selected.area ? `, ${selected.area}` : ""}. Show me the available slots first.`, { agent: true }),
                    )
                  }
                >
                  Ask Bo to book
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {listOpen && (
        <Sheet title={`${list.length} place${list.length === 1 ? "" : "s"}`} sub={sugg.reason || undefined} onClose={() => setListOpen(false)}>
          {list.map((r, i) => (
            <button
              key={`${r.name}-${i}`}
              className={`row ${i + 1 === active ? "tint-green" : ""}`}
              style={{ width: "100%", border: "none", textAlign: "left", flex: "none" }}
              onClick={() => { setActive(i + 1); setListOpen(false); }}
            >
              <span className="t-h2" style={{ width: 22, flex: "none" }}>{i + 1}</span>
              <div className="vstack grow" style={{ gap: 1, minWidth: 0 }}>
                <span className="t-h2 clip">{r.name}</span>
                <span className="t-cap clip">{[r.rating, r.priceRange, r.cuisine, r.area].filter(Boolean).join(" · ")}</span>
              </div>
              {location && r.lat && r.lng ? (
                <span className="t-cap" style={{ flex: "none" }}>~{formatDistance(haversineKm(location, { lat: r.lat, lng: r.lng }))}</span>
              ) : null}
            </button>
          ))}
        </Sheet>
      )}
    </div>
  );
}

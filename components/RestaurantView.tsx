"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { startChatHandoff } from "@/lib/chat-handoff";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Star, Utensils, ExternalLink, Navigation, Bot, CalendarCheck, Map as MapIcon } from "lucide-react";
import { useUser } from "@/app/context/UserContext";
import {
    buildUberDeepLink,
    buildOlaDeepLink,
    buildGoogleMapsDirectionsLink,
    buildSwiggyOrderLink,
    buildZomatoOrderLink,
} from "@/lib/deeplinks";
import { ShareButton } from "@/components/ShareButton";
import { usePartners } from "@/lib/feature-flags";
import { MeshiMap } from "@/components/web/MeshiMap";
import { setActiveRestaurants } from "@/lib/mobile-handoff";
import {
    haversineKm,
    formatDistance,
    etaMinutes,
    ratingNumber,
    restaurantImage,
} from "@/lib/restaurants";
import type { Restaurant, RestaurantSuggestion } from "@/lib/types";

interface RestaurantViewProps {
    data: RestaurantSuggestion;
    /** Bo is still answering; ordering starts a new chat and would drop that answer. */
    busy?: boolean;
}

type Coords = { lat: number; lng: number };

/** A map marker's data. `stableId` is the index in data.restaurants, so it
 *  survives re-sorting; `label` is the number the user sees after the sort. */
type MapPin = {
    lat: number;
    lng: number;
    label: number;
    stableId: number;
    title: string;
};

// ---------- Local helper components ----------


// ---------- Skeleton card for loading state ----------

function RestaurantCardSkeleton() {
    const shimmer: React.CSSProperties = {
        background: "var(--m-cream-2)",
        borderRadius: "8px",
    };
    return (
        <div
            style={{
                background: "var(--m-card)",
                border: "1px solid var(--m-ink-faint)",
                borderRadius: "14px",
                overflow: "hidden",
            }}
        >
            {/* Photo placeholder */}
            <div
                className="aspect-[4/3] animate-pulse"
                style={{ background: "var(--m-cream-2)" }}
            />
            {/* Body */}
            <div style={{ padding: "14px 16px 16px" }}>
                <div className="animate-pulse" style={{ ...shimmer, width: "60%", height: "18px" }} />
                <div
                    className="animate-pulse"
                    style={{ ...shimmer, width: "40%", height: "13px", marginTop: "6px" }}
                />
                <div
                    className="animate-pulse"
                    style={{ ...shimmer, width: "75%", height: "12px", marginTop: "10px" }}
                />
                <div className="flex gap-2" style={{ marginTop: "16px" }}>
                    <div className="animate-pulse" style={{ ...shimmer, width: "80px", height: "28px", borderRadius: "980px" }} />
                    <div className="animate-pulse" style={{ ...shimmer, width: "60px", height: "28px", borderRadius: "980px" }} />
                    <div className="animate-pulse" style={{ ...shimmer, width: "60px", height: "28px", borderRadius: "980px" }} />
                </div>
            </div>
        </div>
    );
}

// ---------- Empty state ----------

function RestaurantEmptyState() {
    return (
        <div
            className="flex flex-col items-center justify-center text-center py-12 px-6"
            style={{ color: "var(--m-ink-soft)" }}
        >
            <Utensils className="w-10 h-10 mb-3" style={{ opacity: 0.4 }} />
            <p style={{ fontSize: "16px", fontWeight: 600, color: "var(--m-ink-soft)", marginBottom: "4px" }}>
                No restaurants found
            </p>
            <p style={{ fontSize: "13px", lineHeight: 1.5, maxWidth: "260px" }}>
                Try asking for a different dish or a broader area. The map might still have results nearby.
            </p>
        </div>
    );
}

// Shared pill styles. Keep CTAs consistent across groups.
/**
 * Partner brand pills. GROUND stays the partner's, INK is chosen per ground —
 * the same call the web .mp-* chips and the landing tiles already made, and it
 * is deliberately NOT uniform.
 *
 * WHY THIS EXISTS. These were Tailwind palette classes plus `text-white`, and
 * the white NEVER APPLIED: meshi-b.css sets `a { color: var(--m-forest) }`
 * UNLAYERED, which beats a `text-white` utility inside @layer regardless of
 * specificity. So every one of these rendered forest-on-brand — measured
 * 1.56/2.57/2.54/2.83/2.15 in light and as low as 1.00 (Directions, dark),
 * against a 4.5 requirement for their 12px/600 labels. Setting ink INLINE is
 * what defeats that rule rather than fighting it.
 *
 * The grounds are also the partners' REAL colours now; the Tailwind palette
 * approximations disagreed with the same brands elsewhere in the app — the
 * orange here was a different orange from the one meshi-app.css and the
 * landing tiles use for Swiggy. (Stated without the literals: check:hex reads
 * comments too, and rightly flagged them.)
 *
 * Measured with the ink below: Maps 4.51, Uber 17.4, Ola 5.84, Swiggy 7.77,
 * Zomato 4.59 — all clear AA, and unchanged by theme since both sides are
 * fixed brand values.
 */
// hex-ok-start: partners' own brand colours + the ink measured against each.
const BRAND = {
  maps:   { bg: "#1A73E8", ink: "#FFFFFF" },
  uber:   { bg: "#1A1A1A", ink: "#FFFFFF" },
  ola:    { bg: "#0FA05A", ink: "#0A0A0A" },
  swiggy: { bg: "#FC8019", ink: "#0A0A0A" },
  zomato: { bg: "#E23744", ink: "#0A0A0A" },
} as const;
// hex-ok-end

const pillStyle: React.CSSProperties = {
    fontSize: "12px",
    fontWeight: 600,
    padding: "6px 12px",
    borderRadius: "980px",
    whiteSpace: "nowrap",
};

const labelStyle: React.CSSProperties = {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "var(--m-ink-soft)",
    marginBottom: "6px",
};

function RestaurantCard({
    restaurant,
    stableId,
    displayNumber,
    userLocation,
    dishName,
    selected,
    onSelect,
    cardRef,
}: {
    restaurant: Restaurant;
    stableId: number;
    displayNumber: number;
    userLocation: Coords | null;
    dishName?: string;
    selected: boolean;
    onSelect: (stableId: number) => void;
    cardRef?: (el: HTMLElement | null) => void;
}) {
    const partners = usePartners();
    
    const hasCoords = typeof restaurant.lat === "number" && typeof restaurant.lng === "number";
    const dropoff: Coords | null = hasCoords
        ? { lat: restaurant.lat as number, lng: restaurant.lng as number }
        : null;
    const distanceKm =
        userLocation && dropoff ? haversineKm(userLocation, dropoff) : null;

    // Build action URLs
    const directionsUrl = userLocation && dropoff ? buildGoogleMapsDirectionsLink(userLocation, dropoff) : null;
    // Uber needs only the destination: without our location it uses the
    // phone's GPS for pickup (pickup=my_location, lib/deeplinks).
    const uberUrl = dropoff ? buildUberDeepLink(userLocation, dropoff, restaurant.name, restaurant.area) : null;
    const olaUrl = userLocation && dropoff ? buildOlaDeepLink(userLocation, dropoff, restaurant.name) : null;
    const swiggySearchUrl = dishName
        ? buildSwiggyOrderLink(dishName, userLocation?.lat, userLocation?.lng)
        : restaurant.swiggyUrl || null;
    // Zomato only while its partner flag is on (lib/partners.ts).
    const zomatoSearchUrl = !partners.zomato
        ? null
        : dishName
          ? buildZomatoOrderLink(dishName)
          : restaurant.zomatoUrl || null;

    const hasGoThere = Boolean(directionsUrl || uberUrl || olaUrl);
    const hasOrderIn = Boolean(swiggySearchUrl || zomatoSearchUrl);

    return (
        <article
            ref={cardRef}
            className="group"
            onMouseEnter={() => onSelect(stableId)}
            onClick={() => onSelect(stableId)}
            style={{
                background: "var(--m-card)",
                border: selected
                    ? "2px solid var(--m-forest)"
                    : "1px solid var(--m-ink-faint)",
                borderRadius: "14px",
                overflow: "hidden",
                transition: "border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease",
                boxShadow: selected ? "var(--m-shadow-lift)" : "none",
                cursor: "pointer",
                scrollMarginTop: "12px",
            }}
        >
            {/* Thumbnail — 4:3 aspect gives photo ~60% card dominance (Sweetgreen-style) */}
            <div
                className="aspect-[4/3] relative overflow-hidden"
                style={{ background: "var(--m-cream-2)" }}
            >
                <img
                    src={restaurantImage(stableId)}
                    alt={restaurant.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    onError={(e) => {
                        (e.target as HTMLImageElement).src = restaurantImage(0);
                    }}
                />

                {/* Numbered pin badge (display order, matches the map pin number) */}
                <div
                    className="absolute top-3 left-3 flex items-center justify-center"
                    style={{
                        width: "28px",
                        height: "28px",
                        borderRadius: "50%",
                        background: "var(--m-forest)",
                        color: "var(--m-on-deep)",
                        fontSize: "13px",
                        fontWeight: 700,
                        boxShadow: "var(--m-shadow-lift)",
                    }}
                    aria-label={`Marker ${displayNumber}`}
                >
                    {displayNumber}
                </div>

                {/* Rating pill — cleaner, flatter, Sweetgreen-style */}
                <div
                    className="absolute top-3 right-3 flex items-center gap-1"
                    style={{
                        background: "var(--m-ink)",
                        padding: "4px 9px",
                        borderRadius: "980px",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "var(--m-on-deep)",
                    }}
                >
                    <Star className="w-3 h-3" style={{ color: "var(--m-orange)" }} fill="var(--m-orange)" />
                    {restaurant.rating}
                </div>
            </div>

            {/* Body */}
            <div style={{ padding: "14px 16px 16px" }}>
                {/* Title */}
                <h3
                    style={{
                        fontSize: "18px",
                        fontWeight: 700,
                        lineHeight: 1.2,
                        letterSpacing: "-0.022em",
                        color: "var(--m-ink)",
                    }}
                >
                    {restaurant.name}
                </h3>
                <p
                    style={{
                        fontSize: "13px",
                        marginTop: "2px",
                        color: "var(--m-ink-soft)",
                    }}
                >
                    {restaurant.area}
                </p>

                {/* Meta row: cuisine · price · distance · ETA */}
                <div
                    className="flex items-center flex-wrap gap-x-1.5"
                    style={{
                        fontSize: "12px",
                        color: "var(--m-ink-soft)",
                        marginTop: "8px",
                        fontWeight: 500,
                    }}
                >
                    {restaurant.cuisine && <span>{restaurant.cuisine}</span>}
                    {restaurant.cuisine && <span aria-hidden>·</span>}
                    <span>{restaurant.priceRange}</span>
                    {distanceKm !== null && (
                        <>
                            <span aria-hidden>·</span>
                            <span>{formatDistance(distanceKm)}</span>
                            <span aria-hidden>·</span>
                            <span>{etaMinutes(distanceKm)}</span>
                        </>
                    )}
                </div>

                {/* Action groups */}
                {hasGoThere && (
                    <div style={{ marginTop: "14px" }}>
                        <div style={labelStyle}>Go there</div>
                        <div className="flex flex-wrap gap-2">
                            {directionsUrl && (
                                <a
                                    href={directionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 brand-pill transition-colors"
                                    style={{ ...pillStyle, background: BRAND.maps.bg, color: BRAND.maps.ink }}
                                >
                                    <Navigation className="w-3 h-3" /> Directions
                                </a>
                            )}
                            {uberUrl && (
                                <a
                                    href={uberUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 brand-pill transition-colors"
                                    style={{ ...pillStyle, background: BRAND.uber.bg, color: BRAND.uber.ink }}
                                >
                                    Uber
                                </a>
                            )}
                            {olaUrl && (
                                <a
                                    href={olaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 brand-pill transition-colors"
                                    style={{ ...pillStyle, background: BRAND.ola.bg, color: BRAND.ola.ink }}
                                >
                                    Ola
                                </a>
                            )}
                        </div>
                    </div>
                )}

                {hasOrderIn && (
                    <div style={{ marginTop: "12px" }}>
                        <div style={labelStyle}>Order in</div>
                        <div className="flex flex-wrap gap-2">
                            {swiggySearchUrl && (
                                <a
                                    href={swiggySearchUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 brand-pill transition-colors"
                                    style={{ ...pillStyle, background: BRAND.swiggy.bg, color: BRAND.swiggy.ink }}
                                >
                                    Swiggy <ExternalLink className="w-3 h-3" />
                                </a>
                            )}
                            {zomatoSearchUrl && (
                                <a
                                    href={zomatoSearchUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 brand-pill transition-colors"
                                    style={{ ...pillStyle, background: BRAND.zomato.bg, color: BRAND.zomato.ink }}
                                >
                                    Zomato <ExternalLink className="w-3 h-3" />
                                </a>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </article>
    );
}

// ---------- Filter chips ----------

type SortKey = "default" | "rating" | "distance" | "price";

const SORT_OPTIONS: Array<{ key: SortKey; label: string; requiresLocation?: boolean }> = [
    { key: "default", label: "Recommended" },
    { key: "rating", label: "Top rated" },
    { key: "distance", label: "Nearest", requiresLocation: true },
    { key: "price", label: "Price" },
];

function FilterChips({
    value,
    onChange,
    hasLocation,
}: {
    value: SortKey;
    onChange: (key: SortKey) => void;
    hasLocation: boolean;
}) {
    return (
        <div
            role="group"
            aria-label="Sort restaurants"
            className="flex flex-wrap gap-2"
            style={{ marginBottom: "16px" }}
        >
            {SORT_OPTIONS.map((opt) => {
                const disabled = opt.requiresLocation && !hasLocation;
                const active = value === opt.key;
                return (
                    <button
                        key={opt.key}
                        type="button"
                        disabled={disabled}
                        onClick={() => onChange(opt.key)}
                        style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            padding: "6px 14px",
                            borderRadius: "980px",
                            border: active
                                ? "1px solid var(--m-forest)"
                                : "1px solid var(--m-ink-faint)",
                            background: active ? "var(--m-forest)" : "transparent",
                            color: active
                                ? "var(--m-on-deep)"
                                : disabled
                                ? "var(--m-ink-soft)"
                                : "var(--m-ink)",
                            cursor: disabled ? "not-allowed" : "pointer",
                            opacity: disabled ? 0.5 : 1,
                            transition: "all 160ms ease",
                        }}
                        title={disabled ? "Enable location to sort by distance" : undefined}
                    >
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}

// Parse a price string like "₹₹₹" or "$$" or "₹500" into a comparable number.
// Returns 0 for unknown so unknowns sort to the top when ascending.
function priceScore(priceRange: string | undefined): number {
    if (!priceRange) return 0;
    const symbolCount = (priceRange.match(/[₹$€£]/g) || []).length;
    if (symbolCount > 0) return symbolCount;
    const numeric = parseFloat(priceRange.replace(/[^0-9.]/g, ""));
    return Number.isFinite(numeric) ? numeric : 0;
}


function RestaurantMap({
    pins,
    center,
    selectedStableId,
    onSelect,
    apiKey,
    embedFallbackUrl,
}: {
    pins: MapPin[];
    center: Coords;
    selectedStableId: number | null;
    onSelect: (stableId: number) => void;
    apiKey: string;
    embedFallbackUrl: string | null;
}) {
    // Delegates to components/web/MeshiMap — the shared w7c-styled map, which
    // also backs /dine-out. The Google Maps wiring is unchanged (same loader
    // id, fitBounds, panTo, gm_authFailure hook and both fallbacks); only the
    // cartography and the pins were redesigned. Keeping ONE map implementation
    // is the point: two would drift the way `mm-dot` did.
    return (
        <div className="relative w-full overflow-hidden h-[320px] md:h-[500px]">
            <MeshiMap
                pins={pins.map((p) => ({
                    id: p.stableId,
                    lat: p.lat,
                    lng: p.lng,
                    label: p.label,
                    title: p.title,
                }))}
                center={center}
                selectedId={selectedStableId}
                onSelect={onSelect}
                apiKey={apiKey}
                embedFallbackUrl={embedFallbackUrl}
            />
        </div>
    );
}

// ---------- Main component ----------

export function RestaurantView({ data, busy }: RestaurantViewProps) {
    const partners = usePartners();
    const router = useRouter();
    const { location } = useUser();
    const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

    // Selection is tracked by STABLE ID (original index in data.restaurants)
    // so sorting never breaks the selection or ref bookkeeping.
    const [selectedStableId, setSelectedStableId] = useState<number | null>(null);
    const [sortKey, setSortKey] = useState<SortKey>("default");
    // cardRefs indexed by stableId (original position), so sort is purely visual.
    const cardRefs = useRef<Record<number, HTMLElement | null>>({});
    // Carousel container on mobile — used as the IntersectionObserver root so
    // we can tell which card is centered in the horizontal scroll view.
    const carouselRef = useRef<HTMLDivElement | null>(null);
    // When handleSelect programmatically scrolls a card into view, IntersectionObserver
    // will fire with a new "centered" card and flip selection back, creating a loop
    // on mobile. This flag suppresses observer-driven updates during a programmatic scroll.
    const suppressObserverRef = useRef(false);

    // Sort the full restaurant list by the active sort key. Each entry keeps its
    // stableId (original index) and gets a displayNumber (post-sort position + 1)
    // that the UI uses for pin badges + map markers.
    const sortedEntries = useMemo(() => {
        const base = (data.restaurants || []).map((restaurant, i) => ({
            restaurant,
            stableId: i,
        }));

        const withDistance = base.map((e) => {
            const hasCoords =
                typeof e.restaurant.lat === "number" &&
                typeof e.restaurant.lng === "number";
            const distanceKm =
                hasCoords && location
                    ? haversineKm(location, {
                          lat: e.restaurant.lat as number,
                          lng: e.restaurant.lng as number,
                      })
                    : Infinity;
            return { ...e, distanceKm };
        });

        const sorted = [...withDistance];
        if (sortKey === "rating") {
            sorted.sort(
                (a, b) =>
                    ratingNumber(b.restaurant.rating) - ratingNumber(a.restaurant.rating)
            );
        } else if (sortKey === "price") {
            sorted.sort(
                (a, b) =>
                    priceScore(a.restaurant.priceRange) - priceScore(b.restaurant.priceRange)
            );
        } else if (sortKey === "distance") {
            sorted.sort((a, b) => a.distanceKm - b.distanceKm);
        }

        return sorted.map((e, i) => ({ ...e, displayNumber: i + 1 }));
    }, [data.restaurants, sortKey, location]);

    // Map pins: only entries with real coordinates. Pin labels match the card's
    // displayNumber so pin "3" on the map is the same as card "3" in the list.
    const mapPins = useMemo<MapPin[]>(
        () =>
            sortedEntries
                .filter(
                    (e) =>
                        typeof e.restaurant.lat === "number" &&
                        typeof e.restaurant.lng === "number"
                )
                .map((e) => ({
                    lat: e.restaurant.lat as number,
                    lng: e.restaurant.lng as number,
                    label: e.displayNumber,
                    stableId: e.stableId,
                    title: e.restaurant.name,
                })),
        [sortedEntries]
    );

    // Determine map center: user location, else first pin, else India default.
    const mapCenter: Coords = useMemo(
        () =>
            location ||
            (mapPins.length > 0
                ? { lat: mapPins[0].lat, lng: mapPins[0].lng }
                : { lat: 28.6139, lng: 77.209 }),
        [location, mapPins]
    );

    // Iframe Embed fallback URL for when the JS API can't load.
    const embedUrl = useMemo(() => {
        if (!mapsApiKey) return null;
        const params = new URLSearchParams({
            key: mapsApiKey,
            q: data.query || "restaurants",
            center: `${mapCenter.lat},${mapCenter.lng}`,
            zoom: "13",
        });
        return `https://www.google.com/maps/embed/v1/search?${params.toString()}`;
    }, [mapsApiKey, data.query, mapCenter]);

    // Unified selection handler: both map pins and cards call this with a stableId.
    // On desktop, scrolls the vertical list. On mobile carousel, scrolls horizontally.
    const handleSelect = (stableId: number) => {
        setSelectedStableId(stableId);
        suppressObserverRef.current = true;
        const el = cardRefs.current[stableId];
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
        }
        // Allow observer to resume after the programmatic scroll animation settles.
        setTimeout(() => {
            suppressObserverRef.current = false;
        }, 600);
    };

    // Mobile carousel IntersectionObserver: when a card snaps into center,
    // update selectedStableId so the map pin highlights in sync.
    useEffect(() => {
        const container = carouselRef.current;
        if (!container) return;
        // Only observe on mobile-width viewports where the carousel is visible.
        // On desktop (md+), the carousel is hidden and the vertical list is shown.
        const mql = window.matchMedia("(min-width: 768px)");
        if (mql.matches) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (suppressObserverRef.current) return;
                for (const entry of entries) {
                    if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
                        const sid = Number(
                            (entry.target as HTMLElement).dataset.stableid
                        );
                        if (!Number.isNaN(sid)) {
                            setSelectedStableId(sid);
                        }
                    }
                }
            },
            {
                root: container,
                threshold: 0.6,
            }
        );

        // Observe every card element inside the carousel.
        const cards = container.querySelectorAll<HTMLElement>("[data-stableid]");
        cards.forEach((card) => observer.observe(card));

        return () => observer.disconnect();
    }, [sortedEntries]);

    // Render a single card instance (shared between desktop list and mobile carousel).
    const renderCard = (entry: (typeof sortedEntries)[number]) => (
        <RestaurantCard
            key={entry.stableId}
            restaurant={entry.restaurant}
            stableId={entry.stableId}
            displayNumber={entry.displayNumber}
            userLocation={location}
            dishName={data.dishName}
            selected={selectedStableId === entry.stableId}
            onSelect={handleSelect}
            cardRef={(el) => {
                cardRefs.current[entry.stableId] = el;
            }}
        />
    );

    const emptyMessage = <RestaurantEmptyState />;

    return (
        <Card
            className="w-full overflow-hidden shadow-none border-0"
            style={{
                background: "var(--m-card)",
                color: "var(--m-ink)",
                borderRadius: "12px",
                padding: "28px",
            }}
        >
            {/* Header */}
            <div style={{ marginBottom: "24px" }}>
                <div className="flex items-center justify-between" style={{ marginBottom: "8px" }}>
                    <div className="flex items-center gap-2" style={{ color: "var(--figure-accent)" }}>
                        <Utensils className="w-4 h-4" />
                        <span
                            style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                textTransform: "uppercase",
                                letterSpacing: "-0.01em",
                            }}
                        >
                            Dine Out
                        </span>
                        {sortedEntries.length > 0 && (
                            <span
                                style={{
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: "980px",
                                    background: "var(--m-tint-green)",
                                    color: "var(--figure-accent)",
                                }}
                            >
                                {sortedEntries.length}
                            </span>
                        )}
                    </div>
                    <ShareButton
                        title="Restaurant Suggestions"
                        text={`Check out these restaurant suggestions: ${data.reason}`}
                    />
                </div>
                <h2
                    style={{
                        fontSize: "28px",
                        fontWeight: 600,
                        lineHeight: 1.14,
                        letterSpacing: "0.007em",
                        color: "var(--m-ink)",
                    }}
                >
                    Restaurant Suggestions
                </h2>
                <p
                    style={{
                        marginTop: "4px",
                        fontSize: "14px",
                        lineHeight: 1.43,
                        letterSpacing: "-0.016em",
                        color: "var(--m-ink-soft)",
                    }}
                >
                    {data.reason}
                </p>

                {/* Full dine-out view (w9e/w7c). Hands the SAME suggestion object
                    to /dine-out through the existing sessionStorage bridge, so the
                    list, the map and the ride screen all read one source. */}
                <div className="flex gap-2 flex-wrap" style={{ marginTop: "12px" }}>
                    <button
                        onClick={() => {
                            setActiveRestaurants(data);
                            router.push("/dine-out");
                        }}
                        className="dchip"
                        style={{ background: "var(--m-forest)", color: "var(--m-on-deep)", height: 36 }}
                        aria-label="Open the full dine-out view"
                    >
                        <MapIcon width={14} height={14} aria-hidden />
                        {(data.restaurants?.length ?? 0) > 1
                            ? `See all ${data.restaurants?.length} on a map`
                            : "See it on a map"}
                    </button>
                </div>

                {/* Delivery order buttons */}
                {data.dishName && location && (
                    <div className="flex gap-2 flex-wrap" style={{ marginTop: "12px" }}>
                        <button
                            disabled={busy}
                            onClick={() => {
                                const prompt = `Order ${data.dishName} for delivery via Swiggy Food. Pick a top-rated nearby restaurant.`;
                                router.push(startChatHandoff("/chat", prompt, { agent: true }));
                            }}
                            className="inline-flex items-center gap-1.5 brand-pill transition-colors"
                            /* a <button>, not an <a>, so its white text DID apply — and white on
                               Swiggy orange measures 2.55. Same near-black ink as the rest. */
                            style={{ fontSize: "12px", fontWeight: 700, padding: "8px 16px", borderRadius: "980px", background: BRAND.swiggy.bg, color: BRAND.swiggy.ink, opacity: busy ? 0.5 : 1 }}
                            aria-label="Use the agent to order via Swiggy Food"
                        >
                            <Bot className="w-3 h-3" /> Order via agent
                        </button>
                        <button
                            disabled={busy}
                            onClick={() => {
                                const prompt = `Book a DineOut table for 2 tonight near me. Find a top restaurant serving ${data.dishName}.`;
                                router.push(startChatHandoff("/chat", prompt, { agent: true }));
                            }}
                            className="inline-flex items-center gap-1.5 transition-colors"
                            style={{ fontSize: "12px", fontWeight: 700, padding: "8px 16px", borderRadius: "980px", background: "var(--m-cream-2)", color: "var(--m-ink)", border: "1px solid var(--m-ink-faint)", opacity: busy ? 0.5 : 1 }}
                            aria-label="Use the agent to book a DineOut table"
                        >
                            <CalendarCheck className="w-3 h-3" /> Book a table
                        </button>
                        <a
                            href={buildSwiggyOrderLink(data.dishName, location.lat, location.lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 brand-pill transition-colors"
                            style={{ fontSize: "12px", fontWeight: 600, padding: "8px 16px", borderRadius: "980px", background: BRAND.swiggy.bg, color: BRAND.swiggy.ink }}
                        >
                            Open Swiggy <ExternalLink className="w-3 h-3" />
                        </a>
                        {partners.zomato && (
                            <a
                                href={buildZomatoOrderLink(data.dishName)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 brand-pill transition-colors"
                                style={{ fontSize: "12px", fontWeight: 600, padding: "8px 16px", borderRadius: "980px", background: BRAND.zomato.bg, color: BRAND.zomato.ink }}
                            >
                                Open Zomato <ExternalLink className="w-3 h-3" />
                            </a>
                        )}
                    </div>
                )}
            </div>

            {/* Filter chips */}
            {sortedEntries.length > 1 && (
                <FilterChips
                    value={sortKey}
                    onChange={setSortKey}
                    hasLocation={!!location}
                />
            )}

            {/* ============================================================
                MOBILE layout (<md): map on top, horizontal snap carousel below.
                Carousel cards are ~280px wide, snap to center, one visible
                at a time with peek of the next card on both sides.
               ============================================================ */}
            <div className="block md:hidden" style={{ marginBottom: "16px" }}>
                <RestaurantMap
                    pins={mapPins}
                    center={mapCenter}
                    selectedStableId={selectedStableId}
                    onSelect={handleSelect}
                    apiKey={mapsApiKey}
                    embedFallbackUrl={embedUrl}
                />
            </div>

            {sortedEntries.length > 0 ? (
                <>
                    {/* Carousel hint */}
                    <div
                        className="flex md:hidden items-center justify-between"
                        style={{ marginBottom: "8px" }}
                    >
                        <span style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--m-ink-soft)",
                        }}>
                            {sortedEntries.length} restaurants
                        </span>
                        <span style={{
                            fontSize: "12px",
                            color: "var(--m-ink-soft)",
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                        }}>
                            Swipe to explore →
                        </span>
                    </div>

                    <div
                        ref={carouselRef}
                        className="flex md:hidden gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-2 px-4 hide-scrollbar"
                        style={{
                            WebkitOverflowScrolling: "touch",
                        }}
                    >
                        {sortedEntries.map((entry) => (
                            <div
                                key={entry.stableId}
                                data-stableid={entry.stableId}
                                className="snap-center shrink-0"
                                style={{ width: "80vw", maxWidth: "320px" }}
                            >
                                {renderCard(entry)}
                            </div>
                        ))}
                        {/* End spacer so last card can snap to center */}
                        <div className="shrink-0" style={{ width: "20vw" }} aria-hidden />
                    </div>

                    {/* Dot indicators */}
                    <div
                        className="flex md:hidden items-center justify-center gap-1.5"
                        style={{ paddingTop: "8px", paddingBottom: "4px" }}
                    >
                        {sortedEntries.map((entry) => (
                            <button
                                key={entry.stableId}
                                type="button"
                                onClick={() => handleSelect(entry.stableId)}
                                aria-label={`Go to ${entry.restaurant.name}`}
                                style={{
                                    width: selectedStableId === entry.stableId ? "18px" : "6px",
                                    height: "6px",
                                    borderRadius: "3px",
                                    background:
                                        selectedStableId === entry.stableId
                                            ? "var(--m-forest)"
                                            : "var(--m-ink-soft)",
                                    opacity: selectedStableId === entry.stableId ? 1 : 0.35,
                                    border: "none",
                                    padding: 0,
                                    cursor: "pointer",
                                    transition: "all 200ms ease",
                                }}
                            />
                        ))}
                    </div>
                </>
            ) : (
                <div className="block md:hidden">{emptyMessage}</div>
            )}

            {/* ============================================================
                DESKTOP layout (md+): vertical scrollable list + sticky map.
               ============================================================ */}
            <div className="hidden md:grid md:grid-cols-[380px_1fr] gap-6">
                <div className="space-y-6 max-h-[700px] overflow-y-auto pr-2" style={{ scrollbarWidth: "thin" }}>
                    {sortedEntries.length > 0
                        ? sortedEntries.map((entry) => renderCard(entry))
                        : emptyMessage}
                </div>

                <div className="sticky top-4 self-start">
                    <RestaurantMap
                        pins={mapPins}
                        center={mapCenter}
                        selectedStableId={selectedStableId}
                        onSelect={handleSelect}
                        apiKey={mapsApiKey}
                        embedFallbackUrl={embedUrl}
                    />
                </div>
            </div>
        </Card>
    );
}

// ---------- Exported skeleton for streaming / loading state ----------

export function RestaurantViewSkeleton() {
    return (
        <Card
            className="w-full overflow-hidden shadow-none border-0"
            style={{
                background: "var(--m-card)",
                color: "var(--m-ink)",
                borderRadius: "12px",
                padding: "28px",
            }}
        >
            {/* Header skeleton */}
            <div style={{ marginBottom: "24px" }}>
                <div
                    className="animate-pulse"
                    style={{ width: "80px", height: "14px", borderRadius: "6px", background: "var(--m-cream-2)", marginBottom: "12px" }}
                />
                <div
                    className="animate-pulse"
                    style={{ width: "65%", height: "24px", borderRadius: "8px", background: "var(--m-cream-2)", marginBottom: "8px" }}
                />
                <div
                    className="animate-pulse"
                    style={{ width: "90%", height: "14px", borderRadius: "6px", background: "var(--m-cream-2)" }}
                />
            </div>

            {/* Body skeleton: cards + map placeholder */}
            <div className="hidden md:grid md:grid-cols-[380px_1fr] gap-6">
                <div className="space-y-6">
                    {[0, 1, 2].map((i) => (
                        <RestaurantCardSkeleton key={i} />
                    ))}
                </div>
                <div
                    className="animate-pulse"
                    style={{
                        borderRadius: "12px",
                        background: "var(--m-cream-2)",
                        height: "500px",
                    }}
                />
            </div>

            {/* Mobile skeleton */}
            <div className="block md:hidden">
                <div
                    className="animate-pulse"
                    style={{
                        borderRadius: "12px",
                        background: "var(--m-cream-2)",
                        height: "320px",
                        marginBottom: "16px",
                    }}
                />
                <div className="flex gap-4 overflow-hidden">
                    {[0, 1].map((i) => (
                        <div key={i} className="shrink-0" style={{ width: "85vw", maxWidth: "340px" }}>
                            <RestaurantCardSkeleton />
                        </div>
                    ))}
                </div>
            </div>
        </Card>
    );
}

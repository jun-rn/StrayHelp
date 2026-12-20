import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  MapPin,
  Plus,
  X,
  Camera,
  AlertCircle,
  CheckCircle2,
  Navigation,
} from "lucide-react";

const RADIUS_KM = 3;
const DEFAULT_CENTER = [28.6139, 77.209]; // Default: New Delhi
const STORAGE_KEY = "strayhelp_reports_v1";

const CATEGORIES = {
  food: { label: "Food & Water", color: "#16a34a", bg: "bg-green-600" },
  shelter: { label: "Shelter / Bed", color: "#ca8a04", bg: "bg-yellow-500" },
  urgent: { label: "Urgent / Injured", color: "#dc2626", bg: "bg-red-600" },
};

const INITIAL_REPORTS = [
  {
    id: 1,
    category: "food",
    caption: "Friendly brown stray near the park gate looks hungry and thirsty.",
    lat: 28.621,
    lng: 77.214,
    photoUrl: "/food_dog.jpeg",
    status: "open",
    createdAt: "12 mins ago",
  },
  {
    id: 2,
    category: "shelter",
    caption:
      "Three indie puppies sleeping on bare concrete outside the metro exit. Need cardboard or a blanket.",
    lat: 28.609,
    lng: 77.201,
    photoUrl: "/shelter_dog.jpeg",
    status: "open",
    createdAt: "28 mins ago",
  },
  {
    id: 3,
    category: "urgent",
    caption:
      "Limping street dog near the market corner, seems to have a hurt front paw.",
    lat: 28.617,
    lng: 77.224,
    photoUrl: "/limp_dog.jpeg",
    status: "open",
    createdAt: "45 mins ago",
  },
];

function getDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createPinIcon(color, isHelped) {
  const fill = isHelped ? "#64748b" : color;
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="
      width: 24px;
      height: 24px;
      border-radius: 50% 50% 50% 0;
      background: ${fill};
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 3px 8px rgba(0,0,0,0.4);
      opacity: ${isHelped ? 0.65 : 1};
    "></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
  });
}

export default function App() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const userMarkerRef = useRef(null);

  const [userLocation, setUserLocation] = useState(DEFAULT_CENTER);
  const [reports, setReports] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_REPORTS;
    } catch {
      return INITIAL_REPORTS;
    }
  });
  const [filter, setFilter] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState("food");
  const [photoPreview, setPhotoPreview] = useState("");
  const [pinCoords, setPinCoords] = useState(DEFAULT_CENTER);
  const [pickingOnMap, setPickingOnMap] = useState(false);

  const [celebrating, setCelebrating] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch (err) {
      console.warn("Could not save reports to localStorage:", err);
    }
  }, [reports]);

  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
    }).setView(DEFAULT_CENTER, 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = [pos.coords.latitude, pos.coords.longitude];
          setUserLocation(coords);
          setPinCoords(coords);
          map.setView(coords, 14);
        },
        () => {}
      );
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e) => {
      if (pickingOnMap) {
        setPinCoords([e.latlng.lat, e.latlng.lng]);
        setPickingOnMap(false);
        setIsModalOpen(true);
      }
    };

    map.on("click", handleMapClick);
    return () => map.off("click", handleMapClick);
  }, [pickingOnMap]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (userMarkerRef.current) userMarkerRef.current.remove();
    userMarkerRef.current = L.circleMarker(userLocation, {
      radius: 8,
      fillColor: "#2563eb",
      color: "#ffffff",
      weight: 3,
      fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip("You are here");

    if (radiusCircleRef.current) radiusCircleRef.current.remove();
    radiusCircleRef.current = L.circle(userLocation, {
      radius: RADIUS_KM * 1000,
      color: "#2563eb",
      weight: 1.5,
      fillColor: "#3b82f6",
      fillOpacity: 0.08,
      dashArray: "6 6",
    }).addTo(map);

    const visibleReports =
      filter === "all" ? reports : reports.filter((r) => r.category === filter);

    visibleReports.forEach((report) => {
      const cat = CATEGORIES[report.category];
      const marker = L.marker([report.lat, report.lng], {
        icon: createPinIcon(cat.color, report.status === "helped"),
      }).addTo(layer);

      marker.on("click", () => {
        setIsListOpen(false);
        setSelectedReport(report);
        map.panTo([report.lat, report.lng]);
      });
    });
  }, [reports, filter, userLocation]);

  const nearbyOpenCount = reports.filter(
    (r) =>
      r.status === "open" &&
      getDistanceKm(userLocation[0], userLocation[1], r.lat, r.lng) <= RADIUS_KM
  ).length;

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!caption.trim()) return;

    const newReport = {
      id: Date.now(),
      category,
      caption: caption.trim(),
      lat: pinCoords[0],
      lng: pinCoords[1],
      photoUrl: photoPreview || "/food_dog.jpeg",
      status: "open",
      createdAt: "Just now",
    };

    setReports((prev) => [newReport, ...prev]);
    setCaption("");
    setPhotoPreview("");
    setIsModalOpen(false);
    setIsListOpen(false);
    setSelectedReport(newReport);
    mapRef.current?.setView([newReport.lat, newReport.lng], 15);
  };

  const toggleHelped = (id) => {
    const current = reports.find((r) => r.id === id);
    const markingAsHelped = current?.status === "open";

    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: r.status === "open" ? "helped" : "open" }
          : r
      )
    );
    setSelectedReport((prev) =>
      prev && prev.id === id
        ? { ...prev, status: prev.status === "open" ? "helped" : "open" }
        : prev
    );

    if (markingAsHelped) {
      setCelebrating(true);
      setTimeout(() => setCelebrating(false), 3000);
    }
  };

  const recenterOnUser = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.latitude, pos.coords.longitude];
        setUserLocation(coords);
        setPinCoords(coords);
        mapRef.current?.setView(coords, 14);
        setTimeout(() => setLocating(false), 3200);
      },
      () => setLocating(false)
    );
  };

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden font-sans">
      {/* Full-screen Map */}
      <div ref={mapContainerRef} className="h-full w-full z-0" />

      {/* Top Bar: Logo + Alert Banner + Filters */}
      <div className="absolute top-3 sm:top-4 left-3 sm:left-4 right-3 sm:right-4 z-[1000] flex flex-col gap-2 pointer-events-none max-w-2xl mx-auto">
        <div className="pointer-events-auto flex items-center justify-between gap-2 sm:gap-3 bg-white/95 backdrop-blur px-3 sm:px-4 py-2 rounded-2xl shadow-lg border border-slate-200">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-12 h-12 sm:w-16 sm:h-16 overflow-hidden rounded-xl shrink-0 flex items-center justify-center bg-white">
              <img
                src="/public_logo.png"
                alt="StrayHelp Logo"
                className="w-full h-full object-contain scale-125"
              />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 leading-tight">
                StrayHelp
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-600">
                <span className="font-semibold text-red-600">
                  {nearbyOpenCount} open alert{nearbyOpenCount === 1 ? "" : "s"}
                </span>{" "}
                within {RADIUS_KM} km
              </p>
            </div>
          </div>

          <button
            onClick={recenterOnUser}
            title="Use my GPS location"
            className="flex items-center gap-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 sm:px-3 py-2 rounded-xl transition shrink-0"
          >
            <Navigation
              className={`w-3.5 h-3.5 ${locating ? "animate-spin text-blue-600" : ""}`}
            />
            {locating ? "Finding..." : "Locate Me"}
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="pointer-events-auto flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm border transition shrink-0 ${
              filter === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            All ({reports.length})
          </button>
          {Object.entries(CATEGORIES).map(([key, cat]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm border transition shrink-0 ${
                filter === key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: cat.color }}
              />
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-left interactive mascot buttons (VISIBLE on both mobile & desktop) */}
      {!selectedReport && !isModalOpen && !isListOpen && (
        <div className="flex items-end gap-2 sm:gap-3 absolute bottom-4 left-3 sm:left-4 z-[900]">
          {/* Button 1: Opens full scrollable Alerts List */}
          <button
            type="button"
            onClick={() => setIsListOpen(true)}
            className="flex flex-col items-center bg-white/95 hover:bg-blue-50 backdrop-blur-sm rounded-2xl p-1.5 sm:p-2 shadow-lg border border-slate-200 transition active:scale-95 cursor-pointer"
          >
            <div className="w-14 h-14 sm:w-24 sm:h-24 overflow-hidden flex items-center justify-center">
              <img
                src="/public_dog_and_cat.png"
                alt="View all alerts"
                className="w-full h-full object-contain scale-125 anim-float"
              />
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-700 mt-0.5 sm:mt-1 whitespace-nowrap">
              All Alerts ({reports.filter((r) => r.status === "open").length})
            </span>
          </button>

          {/* Button 2: Jumps straight to the single nearest open alert */}
          <button
            type="button"
            onClick={() => {
              const openReports = reports.filter((r) => r.status === "open");
              if (openReports.length === 0) return;
              const nearest = openReports.reduce((closest, curr) => {
                const currDist = getDistanceKm(
                  userLocation[0],
                  userLocation[1],
                  curr.lat,
                  curr.lng
                );
                const closestDist = getDistanceKm(
                  userLocation[0],
                  userLocation[1],
                  closest.lat,
                  closest.lng
                );
                return currDist < closestDist ? curr : closest;
              });
              setSelectedReport(nearest);
              mapRef.current?.setView([nearest.lat, nearest.lng], 15);
            }}
            className="flex flex-col items-center bg-white/95 hover:bg-amber-50 backdrop-blur-sm rounded-2xl p-1.5 sm:p-2 shadow-lg border border-slate-200 transition active:scale-95 cursor-pointer"
          >
            <div className="w-14 h-14 sm:w-24 sm:h-24 overflow-hidden flex items-center justify-center">
              <img
                src="/public_dog_wagging_posture.png"
                alt="Jump to nearest alert"
                className="w-full h-full object-contain scale-125 anim-wag"
              />
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-700 mt-0.5 sm:mt-1 whitespace-nowrap">
              Nearest
            </span>
          </button>
        </div>
      )}

      {/* Scrollable All Alerts Drawer */}
      {isListOpen && (
        <div className="absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:w-80 z-[1000] max-h-[60vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">
              All Alerts ({reports.length})
            </h3>
            <button
              onClick={() => setIsListOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto divide-y divide-slate-100">
            {reports.map((report) => (
              <button
                key={report.id}
                onClick={() => {
                  setIsListOpen(false);
                  setSelectedReport(report);
                  mapRef.current?.setView([report.lat, report.lng], 15);
                }}
                className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 transition"
              >
                <img
                  src={report.photoUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.src = "/public_dog_and_cat.png";
                  }}
                  className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold text-white px-2 py-0.5 rounded-full ${
                        CATEGORIES[report.category].bg
                      }`}
                    >
                      {CATEGORIES[report.category].label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {getDistanceKm(
                        userLocation[0],
                        userLocation[1],
                        report.lat,
                        report.lng
                      ).toFixed(1)}{" "}
                      km
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 truncate mt-1">
                    {report.caption}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Map Pin Picker Banner with galloping dog */}
      {pickingOnMap && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900 text-white text-xs sm:text-sm font-medium pl-3 pr-5 py-2 rounded-full shadow-xl flex items-center gap-2 whitespace-nowrap">
          <img
            src="/public_dog_running.png"
            alt=""
            className="w-8 h-8 sm:w-10 sm:h-10 object-contain scale-125 anim-gallop"
          />
          <MapPin className="w-4 h-4 text-yellow-400" />
          Tap anywhere on the map to drop your pin
        </div>
      )}

      {/* Celebration Toast when marking as Helped */}
      {celebrating && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-[2500] bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3">
          <div className="w-12 h-12 sm:w-14 sm:h-14 overflow-hidden bg-white rounded-xl p-1 flex items-center justify-center">
            <img
              src="/public_dog_wagging_posture.png"
              alt="Happy dog"
              className="w-full h-full object-contain scale-125 anim-wag"
            />
          </div>
          <div>
            <p className="font-bold text-sm">Thank you for helping!</p>
            <p className="text-xs text-emerald-100">
              One more tail wagging today.
            </p>
          </div>
        </div>
      )}

      {/* Selected Pin Popup Card with peeking wagging dog */}
      {selectedReport && !isModalOpen && (
        <div className="absolute bottom-4 left-3 right-3 sm:bottom-6 sm:left-6 sm:right-auto sm:w-80 z-[1000]">
          <img
            src="/public_dog_wagging_posture.png"
            alt=""
            className="w-20 h-20 sm:w-24 sm:h-24 object-contain scale-125 ml-auto mr-3 -mb-4 sm:-mb-5 relative z-10 drop-shadow-md pointer-events-none anim-wag"
          />
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="relative h-44 bg-slate-200">
              <img
                src={selectedReport.photoUrl}
                alt="Stray animal"
                onError={(e) => {
                  e.currentTarget.src = "/public_dog_and_cat.png";
                }}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedReport(null)}
                className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white p-1.5 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
              <span
                className={`absolute bottom-2 left-2 text-[11px] font-bold text-white px-2.5 py-1 rounded-full ${
                  CATEGORIES[selectedReport.category].bg
                }`}
              >
                {CATEGORIES[selectedReport.category].label}
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span>{selectedReport.createdAt}</span>
                <span>
                  {getDistanceKm(
                    userLocation[0],
                    userLocation[1],
                    selectedReport.lat,
                    selectedReport.lng
                  ).toFixed(1)}{" "}
                  km away
                </span>
              </div>
              <p className="text-sm text-slate-800 mb-4 leading-snug">
                {selectedReport.caption}
              </p>
              <button
                onClick={() => toggleHelped(selectedReport.id)}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition ${
                  selectedReport.status === "helped"
                    ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                {selectedReport.status === "helped" ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Helped (Tap to Reopen)
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4" /> Mark as Helped
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating "Report Stray Animal" Button (hidden while card or drawer is open on mobile) */}
      {!selectedReport && !isListOpen && (
        <button
          onClick={() => {
            setPinCoords(userLocation);
            setIsListOpen(false);
            setIsModalOpen(true);
          }}
          className="group absolute bottom-4 sm:bottom-6 right-3 sm:right-6 z-[1000] flex items-center gap-1.5 sm:gap-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm pl-2 sm:pl-2.5 pr-3.5 sm:pr-5 py-2 rounded-full shadow-2xl transition active:scale-95 whitespace-nowrap"
        >
          <div className="w-9 h-9 sm:w-12 sm:h-12 overflow-hidden bg-white rounded-full flex items-center justify-center shrink-0">
            <img
              src="/public_dog_running.png"
              alt=""
              className="w-full h-full object-contain scale-125 transition-transform group-hover:scale-150 group-hover:anim-gallop"
            />
          </div>
          <Plus className="w-4 h-4" />
          <span className="sm:hidden">Report</span>
          <span className="hidden sm:inline">Report Stray Animal</span>
        </button>
      )}

      {/* Running dog dashing across screen when Locate Me is clicked */}
      {locating && (
        <img
          src="/public_dog_running.png"
          alt=""
          className="pointer-events-none fixed bottom-24 left-0 z-[1500] w-24 h-24 sm:w-28 sm:h-28 object-contain scale-125 anim-dash drop-shadow-lg"
        />
      )}

      {/* Report Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 sm:w-12 sm:h-12 overflow-hidden flex items-center justify-center">
                  <img
                    src="/public_dog_and_cat.png"
                    alt=""
                    className="w-full h-full object-contain scale-125"
                  />
                </div>
                <h2 className="font-bold text-lg text-slate-900">
                  Report a Stray Animal
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 uppercase">
                  Photo
                </span>
                <div className="mt-1.5 border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:border-blue-500 transition">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="h-32 w-full object-cover rounded-lg"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-500 py-3">
                      <Camera className="w-7 h-7 mb-1 text-slate-400" />
                      <span className="text-sm font-medium">
                        Upload or take a photo
                      </span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </div>
              </label>

              <div>
                <span className="text-xs font-semibold text-slate-600 uppercase">
                  What do they need?
                </span>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {Object.entries(CATEGORIES).map(([key, cat]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategory(key)}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                        category === key
                          ? `${cat.bg} text-white border-transparent`
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-600 uppercase">
                  Caption
                </span>
                <textarea
                  required
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Describe the animal and exact landmark..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800 block">
                    Pin Location
                  </span>
                  {pinCoords[0].toFixed(4)}, {pinCoords[1].toFixed(4)}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setPickingOnMap(true);
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Pick on Map
                </button>
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition"
              >
                Post Alert on Map
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
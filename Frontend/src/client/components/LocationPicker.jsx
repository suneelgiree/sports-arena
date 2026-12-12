import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { toast } from "react-toastify";

const DEFAULT_CENTER = [27.6588, 85.3247]; // Lalitpur

// Tap the map to drop a pin, or use the device location. With readOnly it just shows the pin.
const LocationPicker = ({ value, onChange, readOnly = false, height = 260 }) => {
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const m = L.map(box.current, { scrollWheelZoom: false }).setView(
      value ? [value.lat, value.lng] : DEFAULT_CENTER,
      value ? 15 : 12
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    if (!readOnly) {
      m.on("click", (e) =>
        onChangeRef.current({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) })
      );
    }
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (marker.current) {
      marker.current.remove();
      marker.current = null;
    }
    if (value) {
      marker.current = L.circleMarker([value.lat, value.lng], {
        radius: 10,
        color: "#ffffff",
        weight: 3,
        fillColor: "#10b981",
        fillOpacity: 1,
      }).addTo(m);
      m.setView([value.lat, value.lng], Math.max(m.getZoom(), 14));
    }
  }, [value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error("Your browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      (pos) => onChange({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }),
      () => toast.error("Could not get your location. Allow location access, or tap the map instead."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3 mb-2 text-sm">
          <button type="button" onClick={useMyLocation} className="px-3 py-1 rounded bg-blue-700 hover:bg-blue-600 text-white">
            📍 Use my current location
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="px-3 py-1 rounded border border-gray-600 text-gray-300 hover:text-white">
              Remove pin
            </button>
          )}
          <span className="text-gray-400">
            {value ? `Pin: ${value.lat}, ${value.lng}` : "Or tap the map to drop a pin"}
          </span>
        </div>
      )}
      <div
        ref={box}
        data-testid={readOnly ? "map-readonly" : "map-picker"}
        style={{ height }}
        className="w-full rounded-lg overflow-hidden border border-blue-900/50 z-0"
      />
    </div>
  );
};

LocationPicker.propTypes = {
  value: PropTypes.shape({ lat: PropTypes.number, lng: PropTypes.number }),
  onChange: PropTypes.func,
  readOnly: PropTypes.bool,
  height: PropTypes.number,
};

export default LocationPicker;

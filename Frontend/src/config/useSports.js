import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "./api";
import { FALLBACK_SPORTS } from "./app";

let cache = null;

// Returns the sports the backend supports: [{ key, label, defaultTeamSize }]
export default function useSports() {
  const [sports, setSports] = useState(cache || FALLBACK_SPORTS);

  useEffect(() => {
    if (cache) return;
    axios
      .get(`${API_BASE_URL}/api/sports`)
      .then((res) => {
        cache = res.data.sports;
        setSports(cache);
      })
      .catch(() => {});
  }, []);

  return sports;
}

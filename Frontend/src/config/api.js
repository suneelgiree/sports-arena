// Backend URL: set VITE_API_URL (see .env.docker.example). Falls back to the same
// host the site is opened on, port 8000, so it also works on a LAN / EC2 without config.
const getApiBaseUrl = () => {
  const fromEnv = import.meta.env.VITE_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return `${window.location.protocol}//${window.location.hostname}:8000`;
};

export const API_BASE_URL = getApiBaseUrl();

// Full URL for uploaded images / static files
export const getImageUrl = (imagePath) => {
  if (!imagePath) return null;
  if (imagePath.startsWith("http")) return imagePath;
  return `${API_BASE_URL}/${imagePath}`;
};

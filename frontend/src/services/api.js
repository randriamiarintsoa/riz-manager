import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.DEV
    ? "http://localhost:5000/api"
    : "https://riz-manager.onrender.com/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Ajouter automatiquement le JWT aux requêtes protégées.
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem("rizmanager_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;

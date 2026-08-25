import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

let refreshRequest = null;
let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const status = error.response?.status;
    const url = request?.url || "";
    const isAuthMutation = ["/users/login", "/users/register", "/users/refresh"]
      .some((path) => url.includes(path));

    if (status !== 401 || !request || request._retried || isAuthMutation) {
      return Promise.reject(error);
    }

    request._retried = true;

    try {
      refreshRequest ||= api.post("/users/refresh");
      await refreshRequest;
      return api(request);
    } catch (refreshError) {
      unauthorizedHandler?.();
      return Promise.reject(refreshError);
    } finally {
      refreshRequest = null;
    }
  },
);

export default api;

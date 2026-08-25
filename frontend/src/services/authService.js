import api from "../api/client.js";

export const authService = {
  async register(input) {
    return (await api.post("/users/register", input)).data;
  },
  async login(input) {
    return (await api.post("/users/login", input)).data;
  },
  async logout() {
    return (await api.post("/users/logout")).data;
  },
  async profile() {
    return (await api.get("/users/profile")).data.user;
  },
};

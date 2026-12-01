// api.ts
import axios, { AxiosInstance } from "axios";

const api: AxiosInstance = axios.create({
  baseURL: "https://renewlyapi.vercel.app/api", // Replace with your API's base URL
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer "+ localStorage.getItem("token"), // Example for authentication
  },
});

export default api;

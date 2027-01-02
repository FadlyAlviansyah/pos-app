import axios from 'axios';

const TOKEN_KEY = 'pos_auth_token';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api',
    headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use((config) => {
    const token = getStoredToken();

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            setStoredToken(null);
            window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }

        return Promise.reject(error);
    },
);

export function getStoredToken() {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
    // Pastikan token lama di localStorage selalu dibersihkan
    localStorage.removeItem(TOKEN_KEY);

    if (token) {
        sessionStorage.setItem(TOKEN_KEY, token);
    } else {
        sessionStorage.removeItem(TOKEN_KEY);
    }
}

export default api;

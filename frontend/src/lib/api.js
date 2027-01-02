import axios from 'axios';

const TOKEN_KEY = 'pos_auth_token';

function normalizeBaseUrl(url) {
    // Jika kosong di production, langsung fallback ke URL backend Wasmer
    const fallback = import.meta.env.PROD
        ? 'https://be-pos-app.wasmer.app/api'
        : 'http://localhost:8000/api';

    let cleaned = (url || fallback).trim().replace(/^\/+|\/+$/g, '');

    if (!/^https?:\/\//i.test(cleaned)) {
        cleaned = `https://${cleaned}`;
    }

    console.log('[API BASE URL]:', cleaned);
    return cleaned;
}

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api',
    headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem(TOKEN_KEY);
            window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }

        return Promise.reject(error);
    },
);

export function getStoredToken() {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
    localStorage.removeItem(TOKEN_KEY);

    if (token) {
        sessionStorage.setItem(TOKEN_KEY, token);
    } else {
        sessionStorage.removeItem(TOKEN_KEY);
    }
}

export default api;

import { createContext, useContext, useEffect, useState } from 'react';
import { getStoredToken, setStoredToken } from '../lib/api';
import {
    fetchCurrentUser,
    loginRequest,
    logoutRequest,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const handleUnauthorized = () => {
            setUser(null);
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);

        return () => {
            window.removeEventListener('auth:unauthorized', handleUnauthorized);
        };
    }, []);

    useEffect(() => {
        let active = true;

        async function bootstrapAuth() {
            if (!getStoredToken()) {
                setLoading(false);
                return;
            }

            try {
                const data = await fetchCurrentUser();
                if (active) {
                    setUser(data.user);
                }
            } catch {
                setStoredToken(null);
                if (active) {
                    setUser(null);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        bootstrapAuth();

        return () => {
            active = false;
        };
    }, []);

    async function login(credentials) {
        const data = await loginRequest(credentials);
        setStoredToken(data.token);
        setUser(data.user);
        return data;
    }

    async function logout() {
        try {
            await logoutRequest();
        } finally {
            setStoredToken(null);
            setUser(null);
        }
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth harus digunakan di dalam AuthProvider.');
    }

    return context;
}

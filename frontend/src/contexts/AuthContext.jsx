import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

const TOKEN_KEY = "rizmanager_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Vérifier la session existante au chargement.
  useEffect(() => {
    const verifySession = async () => {
      const token = sessionStorage.getItem(TOKEN_KEY);

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        setUser(response.data.user);
      } catch (error) {
        sessionStorage.removeItem(TOKEN_KEY);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  // Connexion.
  const login = useCallback(async (email, motDePasse) => {
    const response = await api.post("/auth/login", {
      email,
      motDePasse,
    });

    const { token, user } = response.data;

    if (!token || !user) {
      throw new Error("Réponse de connexion invalide.");
    }

    sessionStorage.setItem(TOKEN_KEY, token);
    setUser(user);

    return user;
  }, []);

  // Déconnexion locale.
  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth doit être utilisé dans un AuthProvider."
    );
  }

  return context;
}

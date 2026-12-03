import { useState } from "react";
import { Leaf, LockKeyhole, Mail, Eye, EyeOff } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import "./Login.css";

function Login() {
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email.trim(), motDePasse);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Email ou mot de passe incorrect."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="login-brand-icon">
            <Leaf size={30} />
          </div>

          <h1>RizManager</h1>
          <p>Gestion agricole</p>
        </div>

        <div className="login-heading">
          <h2>Bienvenue !</h2>
          <p>Connectez-vous à votre espace de gestion.</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-field">
            <label htmlFor="login-email">Adresse email</label>

            <div className="login-input-wrapper">
              <Mail size={18} />

              <input
                id="login-email"
                type="email"
                placeholder="exemple@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Mot de passe</label>

            <div className="login-input-wrapper">
              <LockKeyhole size={18} />

              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Votre mot de passe"
                value={motDePasse}
                onChange={(event) => setMotDePasse(event.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? "Connexion en cours..." : "Se connecter"}
          </button>
        </form>

        <div className="login-footer">
          © 2026 RizManager. Tous droits réservés.
        </div>
      </section>
    </main>
  );
}

export default Login;

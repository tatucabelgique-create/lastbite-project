import { useEffect, useState } from "react";
import { sendMagicLink, verifyOtpCode, getCurrentUser, onAuthChange, getErrorMessage } from "../lib/auth";
import { getOwnMerchant, registerMerchant } from "../lib/merchants";
import { createConnectAccount } from "../lib/payments";

// Phase 6 — inscription/connexion commerçant minimale : lien magique (ou
// code OTP en repli, utile en PWA installée), puis formulaire d'inscription
// (nom, pays, ville) si aucun commerçant n'existe encore pour ce compte.
// Pas de vérification manuelle/logo/facturation pour l'instant (Phase 11).
export default function MerchantAuth() {
  const [user, setUser] = useState(undefined); // undefined = pas encore vérifié
  const [merchant, setMerchant] = useState(undefined);

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState(null);

  const [businessName, setBusinessName] = useState("");
  const [country, setCountry] = useState("BE");
  const [city, setCity] = useState("");
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    getCurrentUser().then(setUser);
    return onAuthChange(setUser);
  }, []);

  useEffect(() => {
    if (user) getOwnMerchant(user.id).then(setMerchant);
  }, [user]);

  async function handleSend() {
    try {
      await sendMagicLink(email.trim(), "merchant");
      setSent(true);
      setMsg({ type: "success", text: "Lien envoyé — vérifie tes emails." });
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    }
  }

  async function handleVerifyCode() {
    try {
      await verifyOtpCode(email.trim(), code.trim());
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setRegistering(true);
    setMsg(null);
    try {
      await registerMerchant(user.id, { businessName, country, city });
      setMerchant(await getOwnMerchant(user.id));
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setRegistering(false);
    }
  }

  if (user === undefined) return <p>Chargement…</p>;

  if (!user) {
    return (
      <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
        <h2>Espace commerçant</h2>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="toi@commerce.be"
          style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <button onClick={handleSend} style={{ width: "100%", padding: 10 }}>
          Recevoir un lien de connexion
        </button>
        {msg && <p style={{ color: msg.type === "error" ? "crimson" : "green" }}>{msg.text}</p>}
        {sent && (
          <div style={{ marginTop: 16 }}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code reçu par email"
              style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
            />
            <button onClick={handleVerifyCode} style={{ width: "100%", padding: 10 }}>
              Valider le code
            </button>
          </div>
        )}
      </div>
    );
  }

  if (merchant === undefined) return <p>Chargement…</p>;

  if (!merchant) {
    return (
      <form
        onSubmit={handleRegister}
        style={{ maxWidth: 360, margin: "60px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}
      >
        <h2>Créer ton commerce</h2>
        <input
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          placeholder="Nom du commerce"
          required
          style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        >
          <option value="BE">Belgique</option>
          <option value="FR">France</option>
          <option value="DE">Allemagne</option>
        </select>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Ville"
          style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <button type="submit" disabled={registering} style={{ width: "100%", padding: 10 }}>
          {registering ? "…" : "Créer mon commerce"}
        </button>
        {msg && <p style={{ color: "crimson" }}>{msg.text}</p>}
      </form>
    );
  }

  async function handleConnectStripe() {
    try {
      const url = await createConnectAccount();
      window.location.href = url;
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    }
  }

  return (
    <div style={{ maxWidth: 360, margin: "60px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <h2>Bienvenue, {merchant.business_name}</h2>
      <p>
        {merchant.city}, {merchant.country}
      </p>
      <button type="button" onClick={handleConnectStripe} style={{ width: "100%", padding: 10, marginTop: 8 }}>
        {merchant.stripe_account_id ? "Reprendre la configuration Stripe" : "Connecter mon compte Stripe"}
      </button>
      {msg && <p style={{ color: "crimson" }}>{msg.text}</p>}
      <p style={{ color: "#666", marginTop: 16 }}>Le tableau de bord (publier des paniers) arrive dans une phase suivante.</p>
    </div>
  );
}

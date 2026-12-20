import { useEffect, useState } from "react";
import { sendMagicLink, verifyOtpCode, getCurrentUser, onAuthChange, getErrorMessage } from "../lib/auth";
import { getOwnMerchant, registerMerchant } from "../lib/merchants";
import { createConnectAccount } from "../lib/payments";
import MerchantDashboard from "./MerchantDashboard";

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
      await registerMerchant(user.id, { businessName, country, city, email: user.email });
      setMerchant(await getOwnMerchant(user.id));
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setRegistering(false);
    }
  }

  if (user === undefined) return <p className="page-sub" style={{ textAlign: "center", marginTop: 60 }}>Chargement…</p>;

  if (!user) {
    return (
      <div className="panel">
        <h2>Espace commerçant</h2>
        <div className="field">
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@commerce.be" />
        </div>
        <button className="btn block" onClick={handleSend}>
          Recevoir un lien de connexion
        </button>
        {msg && <p className={msg.type === "error" ? "error-msg" : "success-msg"}>{msg.text}</p>}
        {sent && (
          <div className="field" style={{ marginTop: 18 }}>
            <label>Code reçu par email</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="12345678" inputMode="numeric" />
            <button className="btn secondary small block" style={{ marginTop: 8 }} onClick={handleVerifyCode}>
              Valider le code
            </button>
          </div>
        )}
      </div>
    );
  }

  if (merchant === undefined) return <p className="page-sub" style={{ textAlign: "center", marginTop: 60 }}>Chargement…</p>;

  if (!merchant) {
    return (
      <form onSubmit={handleRegister} className="panel">
        <h2>Créer ton commerce</h2>
        <div className="field">
          <label>Nom du commerce</label>
          <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Nom du commerce" required />
        </div>
        <div className="field">
          <label>Pays</label>
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="BE">Belgique</option>
            <option value="FR">France</option>
            <option value="DE">Allemagne</option>
          </select>
        </div>
        <div className="field">
          <label>Ville</label>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ville" />
        </div>
        <button type="submit" className="btn block" disabled={registering}>
          {registering ? "…" : "Créer mon commerce"}
        </button>
        {msg && <p className="error-msg">{msg.text}</p>}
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
    <div>
      <div className="panel">
        <h2>Bienvenue, {merchant.business_name}</h2>
        <p className="page-sub">
          {merchant.city}, {merchant.country}
        </p>
        <button type="button" className="btn secondary block" onClick={handleConnectStripe}>
          {merchant.stripe_account_id ? "Reprendre la configuration Stripe" : "Connecter mon compte Stripe"}
        </button>
        {msg && <p className="error-msg">{msg.text}</p>}
      </div>
      <MerchantDashboard merchant={merchant} />
    </div>
  );
}

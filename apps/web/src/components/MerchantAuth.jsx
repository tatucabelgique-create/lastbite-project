import { useEffect, useState } from "react";
import { sendMagicLink, verifyOtpCode, getCurrentUser, onAuthChange, getErrorMessage } from "@shared/lib/auth";
import { getOwnMerchant, registerMerchant, uploadMerchantLogo, uploadMerchantBanner } from "@shared/lib/merchants";
import { createConnectAccount } from "@shared/lib/payments";
import { geocodeAddress } from "@shared/lib/geolocation";
import MerchantDashboard from "./MerchantDashboard";

// Même formulaire d'inscription que relief.lu (MerchantRegistrationForm.jsx)
// — adresse complète + géocodage, pas juste nom/pays/ville — adapté à 3 pays
// au lieu d'un seul : format du code postal et libellé du numéro
// d'immatriculation varient selon le pays choisi.
const COUNTRY_INFO = {
  BE: { postalRegex: /^\d{4}$/, postalPlaceholder: "1000", regLabel: "Numéro d'entreprise (BCE)", regPlaceholder: "0123.456.789" },
  FR: { postalRegex: /^\d{5}$/, postalPlaceholder: "75001", regLabel: "SIRET", regPlaceholder: "123 456 789 00012" },
  DE: { postalRegex: /^\d{5}$/, postalPlaceholder: "10115", regLabel: "Numéro au registre du commerce (Handelsregisternummer)", regPlaceholder: "HRB 12345" },
};

// `intent` ("register" | "login") ne change que le texte de l'écran de
// connexion — le mécanisme est le même des deux côtés (lien magique, puis
// formulaire d'inscription si aucune fiche commerçant n'existe encore).
// Distinction demandée explicitement par l'utilisateur entre "Inscrivez
// votre commerce" et "Espace partenaire" dans la nav (App.jsx).
export default function MerchantAuth({ intent = "login" }) {
  const [user, setUser] = useState(undefined); // undefined = pas encore vérifié
  const [merchant, setMerchant] = useState(undefined);

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState(null);

  const [businessName, setBusinessName] = useState("");
  const [country, setCountry] = useState("BE");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registering, setRegistering] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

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
    setMsg(null);
    const info = COUNTRY_INFO[country];
    if (!info.postalRegex.test(postalCode.trim())) {
      setMsg({ type: "error", text: `Code postal invalide pour ce pays (format attendu, ex. : ${info.postalPlaceholder}).` });
      return;
    }
    setRegistering(true);
    try {
      // Non bloquant (comme relief.lu) : si le géocodage échoue, l'inscription
      // se poursuit quand même, juste sans coordonnées pour l'instant.
      const coords = await geocodeAddress(address, postalCode, city, country);
      await registerMerchant(user.id, {
        businessName,
        country,
        address,
        postalCode,
        city,
        phone,
        registrationNumber,
        email: user.email,
        lat: coords?.lat,
        lng: coords?.lng,
      });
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
        <h2>{intent === "register" ? "Inscrivez votre commerce" : "Espace partenaire"}</h2>
        <p className="page-sub">
          {intent === "register"
            ? "Crée ton compte pour commencer à publier des sachets."
            : "Connecte-toi pour gérer tes sachets et tes réservations."}
        </p>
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
          <label>Adresse</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="12 rue du Commerce" required />
        </div>
        <div className="row-2">
          <div className="field">
            <label>Code postal</label>
            <input
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder={COUNTRY_INFO[country].postalPlaceholder}
              required
            />
          </div>
          <div className="field">
            <label>Ville</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ville" required />
          </div>
        </div>
        <div className="field">
          <label>Téléphone</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+32 471 23 45 67" required />
        </div>
        <div className="field">
          <label>{COUNTRY_INFO[country].regLabel}</label>
          <input
            value={registrationNumber}
            onChange={(e) => setRegistrationNumber(e.target.value)}
            placeholder={COUNTRY_INFO[country].regPlaceholder}
            required
          />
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

  async function handleLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const logo_url = await uploadMerchantLogo(user.id, file);
      setMerchant((m) => ({ ...m, logo_url }));
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleBannerChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const banner_url = await uploadMerchantBanner(user.id, file);
      setMerchant((m) => ({ ...m, banner_url }));
    } catch (err) {
      setMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setUploadingBanner(false);
    }
  }

  return (
    <div>
      <div className="panel">
        <h2>Bienvenue, {merchant.business_name}</h2>
        <p className="page-sub">
          {merchant.address && <>{merchant.address}, </>}
          {merchant.postal_code} {merchant.city}, {merchant.country}
          {merchant.phone && <> · {merchant.phone}</>}
        </p>
        <button type="button" className="btn secondary block" onClick={handleConnectStripe}>
          {merchant.stripe_account_id ? "Reprendre la configuration Stripe" : "Connecter mon compte Stripe"}
        </button>
        {msg && <p className="error-msg">{msg.text}</p>}

        <div className="row-2" style={{ marginTop: 18 }}>
          <div className="field">
            <label>Logo</label>
            {merchant.logo_url && (
              <img src={merchant.logo_url} alt="" style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover", marginBottom: 8 }} />
            )}
            <input type="file" accept="image/*" onChange={handleLogoChange} disabled={uploadingLogo} />
          </div>
          <div className="field">
            <label>Bannière (photo par défaut des sachets)</label>
            {merchant.banner_url && (
              <img src={merchant.banner_url} alt="" style={{ width: "100%", height: 56, borderRadius: 8, objectFit: "cover", marginBottom: 8 }} />
            )}
            <input type="file" accept="image/*" onChange={handleBannerChange} disabled={uploadingBanner} />
          </div>
        </div>
      </div>
      <MerchantDashboard merchant={merchant} />
    </div>
  );
}

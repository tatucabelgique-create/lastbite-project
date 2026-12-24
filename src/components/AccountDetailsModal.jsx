import { useState } from "react";
import { useI18n } from "@shared/lib/i18n.jsx";
import EditFieldModal from "./EditFieldModal.jsx";

const GENDER_OPTIONS_FR = [
  { value: "female", label: "Femme" },
  { value: "male", label: "Homme" },
  { value: "other", label: "Autre" },
  { value: "unspecified", label: "Préfère ne pas dire" },
];
const GENDER_OPTIONS_DE = [
  { value: "female", label: "Frau" },
  { value: "male", label: "Mann" },
  { value: "other", label: "Andere" },
  { value: "unspecified", label: "Keine Angabe" },
];
const DIET_OPTIONS_FR = [
  { value: "vegetarian", label: "Végétarien" },
  { value: "vegan", label: "Vegan" },
];
const DIET_OPTIONS_DE = [
  { value: "vegetarian", label: "Vegetarisch" },
  { value: "vegan", label: "Vegan" },
];
const COUNTRY_OPTIONS = [
  { value: "BE", label: "Belgique" },
  { value: "FR", label: "France" },
  { value: "DE", label: "Allemagne" },
];

// "Détails du compte" (onglet Profil) — écran plein façon TGTG : juste
// "Informations personnelles", tout optionnel ("(optionnel)" tant que
// vide). Pas de section "Adresses de livraison" : LastBite est retrait en
// magasin uniquement, aucune livraison n'existe dans le produit — ajouter
// cette section aurait été une fonctionnalité inventée, pas un habillage.
export default function AccountDetailsModal({ user, profile, onFieldSave, onClose }) {
  const { t, lang } = useI18n();
  const [editingField, setEditingField] = useState(null); // null | "full_name" | "phone" | ...

  const genderOptions = lang === "de" ? GENDER_OPTIONS_DE : GENDER_OPTIONS_FR;
  const dietOptions = lang === "de" ? DIET_OPTIONS_DE : DIET_OPTIONS_FR;

  const rows = [
    { field: "full_name", label: t("pwa.field.name"), type: "text", value: profile?.full_name },
    { field: "email", label: t("pwa.field.email"), value: user?.email, readOnly: true },
    { field: "phone", label: t("pwa.field.phone"), type: "tel", value: profile?.phone },
    { field: "country", label: t("pwa.field.country"), options: COUNTRY_OPTIONS, value: profile?.country },
    { field: "gender", label: t("pwa.field.gender"), options: genderOptions, value: profile?.gender },
    { field: "dietary_preference", label: t("pwa.field.diet"), options: dietOptions, value: profile?.dietary_preference },
    { field: "birth_date", label: t("pwa.field.birthDate"), type: "date", value: profile?.birth_date },
  ];

  const editing = rows.find((r) => r.field === editingField);

  function labelFor(row) {
    if (!row.value) return t("common.optional");
    if (row.options) return row.options.find((o) => o.value === row.value)?.label ?? row.value;
    return row.value;
  }

  return (
    <div className="reservations-screen">
      <div className="reservations-screen-header">
        <button type="button" className="reservations-screen-back" onClick={onClose} aria-label="Retour">
          ←
        </button>
        <h2>{t("pwa.accountDetails")}</h2>
      </div>
      <div className="reservations-screen-body">
        <h3 className="account-section-title">{t("pwa.personalInfo")}</h3>
        {rows.map((row) => (
          <button
            key={row.field}
            type="button"
            className="settings-row"
            disabled={row.readOnly}
            onClick={() => setEditingField(row.field)}
          >
            <span className="settings-row-text">
              <b>{row.label}</b>
              <small>{labelFor(row)}</small>
            </span>
            {!row.readOnly && <span className="settings-row-chevron">›</span>}
          </button>
        ))}
      </div>

      {editing && (
        <EditFieldModal
          label={editing.label}
          type={editing.type}
          value={editing.value}
          options={editing.options}
          onSave={(v) => onFieldSave(editing.field, v)}
          onClose={() => setEditingField(null)}
        />
      )}
    </div>
  );
}

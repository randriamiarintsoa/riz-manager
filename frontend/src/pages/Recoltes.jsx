
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Wheat,
} from "lucide-react";

import api from "../services/api";

const initialFormData = {
  cultivateur: "",
  parcelle: "",
  campagne: "",
  dateRecolte: new Date().toISOString().slice(0, 10),
  quantite: "",
  unite: "kg",
  qualite: "Bonne",
  description: "",
};

function getId(value) {
  return typeof value === "object" && value !== null
    ? value._id
    : value || "";
}

function Recoltes() {
  const [recoltes, setRecoltes] = useState([]);
  const [cultivateurs, setCultivateurs] = useState([]);
  const [parcelles, setParcelles] = useState([]);
  const [campagnes, setCampagnes] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingRecolte, setEditingRecolte] = useState(null);
  const [formData, setFormData] = useState(initialFormData);

  const fetchRecoltes = async () => {
    try {
      const response = await api.get("/recoltes");
      const liste = Array.isArray(response.data)
        ? response.data
        : response.data?.data;

      setRecoltes(Array.isArray(liste) ? liste : []);
    } catch (err) {
      console.error("Erreur chargement récoltes :", err);
      throw new Error(
        err.response?.data?.message ||
        "Impossible de charger les récoltes."
      );
    }
  };

  const fetchReferences = async () => {
    const [cultivateursResponse, parcellesResponse, campagnesResponse] =
      await Promise.all([
        api.get("/cultivateurs"),
        api.get("/parcelles"),
        api.get("/campagnes"),
      ]);

    const getList = (response) =>
      Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.data)
        ? response.data.data
        : [];

    setCultivateurs(getList(cultivateursResponse));
    setParcelles(getList(parcellesResponse));
    setCampagnes(getList(campagnesResponse));
  };

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError("");

      await Promise.all([fetchRecoltes(), fetchReferences()]);
    } catch (err) {
      console.error("Erreur chargement module récoltes :", err);
      setError(err.message || "Impossible de charger les données.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openForm = () => {
    setEditingRecolte(null);
    setFormData({
      ...initialFormData,
      dateRecolte: new Date().toISOString().slice(0, 10),
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingRecolte(null);
    setFormData(initialFormData);
    setFormError("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleEdit = (recolte) => {
    setEditingRecolte(recolte);

    setFormData({
      cultivateur: getId(recolte.cultivateur),
      parcelle: getId(recolte.parcelle),
      campagne: getId(recolte.campagne),
      dateRecolte: recolte.dateRecolte
        ? recolte.dateRecolte.slice(0, 10)
        : "",
      quantite: recolte.quantite ?? "",
      unite: recolte.unite || "kg",
      qualite: recolte.qualite || "Bonne",
      description: recolte.description || "",
    });

    setFormError("");
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (
      !formData.cultivateur ||
      !formData.parcelle ||
      !formData.campagne
    ) {
      setFormError(
        "Veuillez sélectionner un cultivateur, une parcelle et une campagne."
      );
      return;
    }

    if (Number(formData.quantite) <= 0) {
      setFormError("La quantité doit être supérieure à zéro.");
      return;
    }

    try {
      setSaving(true);

      const data = {
        ...formData,
        quantite: Number(formData.quantite),
      };

      if (editingRecolte) {
        await api.put(`/recoltes/${editingRecolte._id}`, data);
      } else {
        await api.post("/recoltes", data);
      }

      setShowForm(false);
      setEditingRecolte(null);
      setFormData(initialFormData);

      await fetchRecoltes();

      alert(
        editingRecolte
          ? "Récolte modifiée avec succès !"
          : "Récolte ajoutée avec succès !"
      );
    } catch (err) {
      console.error("Erreur enregistrement récolte :", err);

      setFormError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Impossible d'enregistrer la récolte."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (recolte) => {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette récolte ?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/recoltes/${recolte._id}`);

      setRecoltes((previous) =>
        previous.filter((item) => item._id !== recolte._id)
      );

      alert("Récolte supprimée avec succès !");
    } catch (err) {
      console.error("Erreur suppression récolte :", err);

      alert(
        err.response?.data?.message ||
        "Impossible de supprimer cette récolte."
      );
    }
  };

  const filteredRecoltes = useMemo(() => {
    const recherche = search.toLowerCase();

    return recoltes.filter((recolte) => {
      const cultivateur = recolte.cultivateur || {};
      const parcelle = recolte.parcelle || {};
      const campagne = recolte.campagne || {};

      const texte = [
        cultivateur.nom,
        cultivateur.prenom,
        parcelle.nom,
        campagne.nom,
        recolte.qualite,
        recolte.quantite,
        recolte.unite,
        recolte.description,
      ]
        .join(" ")
        .toLowerCase();

      return texte.includes(recherche);
    });
  }, [recoltes, search]);

  const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("fr-FR");
  };

  const formatQuantity = (quantite, unite) => {
    return `${Number(quantite).toLocaleString("fr-FR")} ${unite || "kg"}`;
  };

  const getQualityStyle = (qualite) => {
    switch (qualite) {
      case "Excellente":
        return styles.excellent;
      case "Bonne":
        return styles.good;
      case "Moyenne":
        return styles.medium;
      case "Faible":
        return styles.low;
      default:
        return styles.good;
    }
  };

  return (
    <section style={styles.page}>
      <div style={styles.heading}>
        <div>
          <h2 style={styles.title}>Gestion des récoltes</h2>
          <p style={styles.subtitle}>
            Enregistrez et suivez la production rizicole de votre coopérative.
          </p>
        </div>

        <button
          type="button"
          style={styles.addButton}
          onClick={openForm}
        >
          <Plus size={17} />
          Nouvelle récolte
        </button>
      </div>

      <div style={styles.summaryGrid}>
        <div style={styles.summary}>
          <div style={styles.summaryIcon}>
            <Wheat size={23} />
          </div>

          <div>
            <span style={styles.summaryLabel}>Total des récoltes</span>
            <strong style={styles.summaryNumber}>
              {recoltes.length}
            </strong>
          </div>
        </div>

        <div style={styles.summary}>
          <div style={styles.summaryIcon}>
            <SproutIcon />
          </div>

          <div>
            <span style={styles.summaryLabel}>Production enregistrée</span>
            <strong style={styles.summaryNumber}>
              {recoltes
                .reduce(
                  (total, item) =>
                    total +
                    (item.unite === "tonne"
                      ? Number(item.quantite) * 1000
                      : Number(item.quantite)),
                  0
                )
                .toLocaleString("fr-FR")}{" "}
              <small>kg</small>
            </strong>
          </div>
        </div>
      </div>

      <div style={styles.panel}>
        <div style={styles.toolbar}>
          <div>
            <h3 style={styles.panelTitle}>Liste des récoltes</h3>
            <p style={styles.resultCount}>
              {filteredRecoltes.length} résultat(s)
            </p>
          </div>

          <div style={styles.actions}>
            <div style={styles.searchBox}>
              <Search size={17} color="#6b7280" />

              <input
                type="text"
                placeholder="Rechercher une récolte..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            <button
              type="button"
              style={styles.refreshButton}
              onClick={fetchAll}
              title="Actualiser"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div style={styles.message}>
            Chargement des récoltes...
          </div>
        ) : error ? (
          <div style={styles.error}>
            {error}
            <button
              type="button"
              onClick={fetchAll}
              style={styles.retryButton}
            >
              Réessayer
            </button>
          </div>
        ) : filteredRecoltes.length === 0 ? (
          <div style={styles.message}>
            Aucune récolte trouvée.
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Cultivateur</th>
                  <th style={styles.th}>Parcelle</th>
                  <th style={styles.th}>Campagne</th>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Quantité</th>
                  <th style={styles.th}>Qualité</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredRecoltes.map((recolte) => (
                  <tr key={recolte._id}>
                    <td style={styles.td}>
                      <strong>
                        {recolte.cultivateur?.nom || "—"}{" "}
                        {recolte.cultivateur?.prenom || ""}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      {recolte.parcelle?.nom || "—"}
                    </td>

                    <td style={styles.td}>
                      {recolte.campagne?.nom || "—"}
                    </td>

                    <td style={styles.td}>
                      {formatDate(recolte.dateRecolte)}
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {formatQuantity(
                          recolte.quantite,
                          recolte.unite
                        )}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.quality,
                          ...getQualityStyle(recolte.qualite),
                        }}
                      >
                        {recolte.qualite}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.rowActions}>
                        <button
                          type="button"
                          title="Modifier"
                          style={styles.editButton}
                          onClick={() => handleEdit(recolte)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          title="Supprimer"
                          style={styles.deleteButton}
                          onClick={() => handleDelete(recolte)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div
          style={styles.overlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeForm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="recolte-form-title"
            style={styles.modal}
          >
            <div style={styles.modalHeader}>
              <div>
                <h2
                  id="recolte-form-title"
                  style={styles.modalTitle}
                >
                  {editingRecolte
                    ? "Modifier la récolte"
                    : "Nouvelle récolte"}
                </h2>

                <p style={styles.modalDescription}>
                  Renseignez les informations de la récolte.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                style={styles.closeButton}
                aria-label="Fermer"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label htmlFor="cultivateur">
                    Cultivateur *
                  </label>

                  <select
                    id="cultivateur"
                    name="cultivateur"
                    value={formData.cultivateur}
                    onChange={handleChange}
                    required
                    style={styles.input}
                  >
                    <option value="">Sélectionner un cultivateur</option>

                    {cultivateurs.map((cultivateur) => (
                      <option
                        key={cultivateur._id}
                        value={cultivateur._id}
                      >
                        {cultivateur.nom} {cultivateur.prenom}
                      </option>
                    ))}
                  </select>

                  {cultivateurs.length === 0 && (
                    <small style={styles.helper}>
                      Aucun cultivateur disponible.
                    </small>
                  )}
                </div>

                <div style={styles.field}>
                  <label htmlFor="parcelle">Parcelle *</label>

                  <select
                    id="parcelle"
                    name="parcelle"
                    value={formData.parcelle}
                    onChange={handleChange}
                    required
                    style={styles.input}
                  >
                    <option value="">Sélectionner une parcelle</option>

                    {parcelles.map((parcelle) => (
                      <option
                        key={parcelle._id}
                        value={parcelle._id}
                      >
                        {parcelle.nom} ({parcelle.superficie}{" "}
                        {parcelle.unite})
                      </option>
                    ))}
                  </select>

                  {parcelles.length === 0 && (
                    <small style={styles.helper}>
                      Aucune parcelle disponible.
                    </small>
                  )}
                </div>

                <div style={styles.fieldFull}>
                  <label htmlFor="campagne">Campagne agricole *</label>

                  <select
                    id="campagne"
                    name="campagne"
                    value={formData.campagne}
                    onChange={handleChange}
                    required
                    style={styles.input}
                  >
                    <option value="">Sélectionner une campagne</option>

                    {campagnes.map((campagne) => (
                      <option
                        key={campagne._id}
                        value={campagne._id}
                      >
                        {campagne.nom} ({campagne.annee})
                      </option>
                    ))}
                  </select>

                  {campagnes.length === 0 && (
                    <small style={styles.helper}>
                      Aucune campagne disponible.
                    </small>
                  )}
                </div>

                <div style={styles.field}>
                  <label htmlFor="dateRecolte">
                    Date de récolte *
                  </label>

                  <input
                    id="dateRecolte"
                    name="dateRecolte"
                    type="date"
                    value={formData.dateRecolte}
                    onChange={handleChange}
                    required
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label htmlFor="qualite">Qualité</label>

                  <select
                    id="qualite"
                    name="qualite"
                    value={formData.qualite}
                    onChange={handleChange}
                    style={styles.input}
                  >
                    <option value="Excellente">Excellente</option>
                    <option value="Bonne">Bonne</option>
                    <option value="Moyenne">Moyenne</option>
                    <option value="Faible">Faible</option>
                  </select>
                </div>

                <div style={styles.field}>
                  <label htmlFor="quantite">Quantité récoltée *</label>

                  <input
                    id="quantite"
                    name="quantite"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={formData.quantite}
                    onChange={handleChange}
                    placeholder="Ex : 1500"
                    required
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label htmlFor="unite">Unité</label>

                  <select
                    id="unite"
                    name="unite"
                    value={formData.unite}
                    onChange={handleChange}
                    style={styles.input}
                  >
                    <option value="kg">Kilogramme (kg)</option>
                    <option value="tonne">Tonne</option>
                  </select>
                </div>

                <div style={styles.fieldFull}>
                  <label htmlFor="description">Description</label>

                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Informations complémentaires..."
                    rows="3"
                    style={styles.textarea}
                  />
                </div>
              </div>

              {formError && (
                <div style={styles.formError}>
                  {formError}
                </div>
              )}

              <div style={styles.formActions}>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={styles.submitButton}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingRecolte
                    ? "Enregistrer les modifications"
                    : "Ajouter la récolte"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function SproutIcon() {
  return <Wheat size={23} />;
}

const styles = {
  page: {
    display: "flex",
    flexDirection: "column",
    gap: 22,
  },
  heading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
  },
  title: {
    margin: 0,
    color: "#1f2937",
    fontSize: 23,
    fontWeight: 700,
  },
  subtitle: {
    margin: "7px 0 0",
    color: "#6b7280",
    fontSize: 14,
  },
  addButton: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    border: "none",
    borderRadius: 9,
    padding: "11px 16px",
    background: "#269b61",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  summaryGrid: {
    display: "flex",
    flexWrap: "wrap",
    gap: 15,
  },
  summary: {
    display: "flex",
    alignItems: "center",
    gap: 15,
    padding: 20,
    background: "#fff",
    border: "1px solid #e8eee9",
    borderRadius: 12,
    minWidth: 230,
  },
  summaryIcon: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 48,
    height: 48,
    borderRadius: 12,
    background: "#e7f5ed",
    color: "#269b61",
  },
  summaryLabel: {
    display: "block",
    color: "#6b7280",
    fontSize: 13,
  },
  summaryNumber: {
    display: "block",
    marginTop: 4,
    color: "#1f2937",
    fontSize: 23,
    fontWeight: 700,
  },
  panel: {
    background: "#fff",
    border: "1px solid #e8eee9",
    borderRadius: 12,
    overflow: "hidden",
  },
  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
    padding: 20,
  },
  panelTitle: {
    margin: 0,
    color: "#1f2937",
    fontSize: 16,
  },
  resultCount: {
    margin: "5px 0 0",
    color: "#9ca3af",
    fontSize: 13,
  },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: 9,
  },
  searchBox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    padding: "0 10px",
  },
  searchInput: {
    width: 210,
    maxWidth: "100%",
    border: "none",
    outline: "none",
    padding: "10px 0",
    fontSize: 13,
  },
  refreshButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 38,
    height: 38,
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    background: "#fff",
    color: "#4b5563",
    cursor: "pointer",
  },
  message: {
    padding: 35,
    textAlign: "center",
    color: "#6b7280",
  },
  error: {
    padding: 25,
    color: "#dc2626",
    textAlign: "center",
  },
  retryButton: {
    display: "block",
    margin: "12px auto 0",
    padding: "8px 14px",
    border: "1px solid #dc2626",
    borderRadius: 7,
    background: "#fff",
    color: "#dc2626",
    cursor: "pointer",
  },
  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 950,
  },
  th: {
    padding: "13px 17px",
    textAlign: "left",
    background: "#f8faf8",
    color: "#6b7280",
    fontSize: 12,
    fontWeight: 600,
    borderTop: "1px solid #edf0ed",
    borderBottom: "1px solid #edf0ed",
  },
  td: {
    padding: "15px 17px",
    color: "#4b5563",
    fontSize: 13,
    borderBottom: "1px solid #f0f2f0",
  },
  quality: {
    display: "inline-block",
    padding: "5px 10px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 600,
  },
  excellent: {
    background: "#dcfce7",
    color: "#15803d",
  },
  good: {
    background: "#ecfdf5",
    color: "#059669",
  },
  medium: {
    background: "#fff7ed",
    color: "#c2410c",
  },
  low: {
    background: "#fef2f2",
    color: "#dc2626",
  },
  rowActions: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  editButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 32,
    height: 32,
    border: "1px solid #dbeafe",
    borderRadius: 7,
    background: "#eff6ff",
    color: "#2563eb",
    cursor: "pointer",
  },
  deleteButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 32,
    height: 32,
    border: "1px solid #fee2e2",
    borderRadius: 7,
    background: "#fef2f2",
    color: "#dc2626",
    cursor: "pointer",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    background: "rgba(15,23,42,0.48)",
  },
  modal: {
    width: "100%",
    maxWidth: 700,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: 14,
    padding: 24,
    boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 15,
    marginBottom: 22,
  },
  modalTitle: {
    margin: 0,
    color: "#1f2937",
    fontSize: 20,
  },
  modalDescription: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: 13,
  },
  closeButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    background: "transparent",
    color: "#6b7280",
    cursor: "pointer",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 17,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },
  fieldFull: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    gridColumn: "1 / -1",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    outlineColor: "#269b61",
    fontSize: 13,
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    outlineColor: "#269b61",
    fontSize: 13,
    resize: "vertical",
  },
  helper: {
    color: "#dc2626",
    fontSize: 12,
  },
  formError: {
    marginTop: 15,
    padding: 11,
    borderRadius: 7,
    background: "#fef2f2",
    color: "#dc2626",
    fontSize: 13,
  },
  formActions: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 22,
  },
  cancelButton: {
    padding: "10px 15px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    color: "#4b5563",
    cursor: "pointer",
  },
  submitButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: 8,
    background: "#269b61",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
};

export default Recoltes;

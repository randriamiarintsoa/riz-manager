
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  ShoppingCart,
  Wallet,
  CircleDollarSign,
  Clock,
  AlertCircle,
} from "lucide-react";
import api from "../services/api";

const emptyForm = {
  cultivateur: "",
  recolte: "",
  client: "",
  telephoneClient: "",
  dateVente: new Date().toISOString().slice(0, 10),
  quantite: "",
  unite: "kg",
  prixUnitaire: "",
  montantPaye: "0",
  description: "",
};

const formatMoney = (value) =>
  `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)} Ar`;

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("fr-FR");
};

const getId = (value) =>
  typeof value === "object" && value !== null ? value._id : value;

const getArray = (response) => {
  if (Array.isArray(response.data)) return response.data;
  return response.data?.data || [];
};

function Ventes() {
  const [ventes, setVentes] = useState([]);
  const [cultivateurs, setCultivateurs] = useState([]);
  const [recoltes, setRecoltes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setError("");

    try {
      const [ventesRes, cultivateursRes, recoltesRes] =
        await Promise.all([
          api.get("/ventes"),
          api.get("/cultivateurs"),
          api.get("/recoltes"),
        ]);

      setVentes(getArray(ventesRes));
      setCultivateurs(getArray(cultivateursRes));
      setRecoltes(getArray(recoltesRes));
    } catch (err) {
      console.error("Erreur chargement ventes :", err);
      setError(
        err.response?.data?.message ||
          "Impossible de charger les données. Vérifiez que le serveur backend est démarré."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredVentes = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return ventes;

    return ventes.filter((vente) => {
      const cultivateur = vente.cultivateur;
      const nomCultivateur = cultivateur
        ? `${cultivateur.nom || ""} ${cultivateur.prenom || ""}`
        : "";

      return [
        vente.client,
        vente.telephoneClient,
        nomCultivateur,
        vente.statutPaiement,
        vente.recolte?.qualite,
      ]
        .join(" ")
        .toLowerCase()
        .includes(value);
    });
  }, [ventes, search]);

  const stats = useMemo(() => {
    return ventes.reduce(
      (result, vente) => {
        result.total += 1;
        result.ca += Number(vente.montantTotal) || 0;
        result.paye += Number(vente.montantPaye) || 0;
        return result;
      },
      { total: 0, ca: 0, paye: 0 }
    );
  }, [ventes]);

  const resteAPayer = stats.ca - stats.paye;

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setError("");
    setModalOpen(true);
  };

  const openEditModal = (vente) => {
    setEditingId(vente._id);

    setForm({
      cultivateur: getId(vente.cultivateur) || "",
      recolte: getId(vente.recolte) || "",
      client: vente.client || "",
      telephoneClient: vente.telephoneClient || "",
      dateVente: vente.dateVente
        ? new Date(vente.dateVente).toISOString().slice(0, 10)
        : "",
      quantite: vente.quantite ?? "",
      unite: vente.unite || "kg",
      prixUnitaire: vente.prixUnitaire ?? "",
      montantPaye: vente.montantPaye ?? 0,
      description: vente.description || "",
    });

    setError("");
    setModalOpen(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const quantite = Number(form.quantite) || 0;
  const prixUnitaire = Number(form.prixUnitaire) || 0;
  const montantTotal = quantite * prixUnitaire;
  const montantPaye = Number(form.montantPaye) || 0;
  const resteForm = montantTotal - montantPaye;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.cultivateur || !form.recolte) {
      setError("Veuillez sélectionner un cultivateur et une récolte.");
      return;
    }

    if (!form.client.trim()) {
      setError("Le nom du client est obligatoire.");
      return;
    }

    if (quantite <= 0 || prixUnitaire < 0) {
      setError("Veuillez saisir une quantité et un prix valides.");
      return;
    }

    if (montantPaye < 0 || montantPaye > montantTotal) {
      setError("Le montant payé doit être compris entre 0 et le montant total.");
      return;
    }

    const payload = {
      ...form,
      quantite,
      prixUnitaire,
      montantPaye,
    };

    setSaving(true);

    try {
      if (editingId) {
        await api.put(`/ventes/${editingId}`, payload);
      } else {
        await api.post("/ventes", payload);
      }

      setModalOpen(false);
      setForm({ ...emptyForm });
      setEditingId(null);
      await fetchData();
    } catch (err) {
      console.error("Erreur enregistrement vente :", err);
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Une erreur est survenue lors de l'enregistrement."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer cette vente ?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/ventes/${id}`);
      await fetchData();
    } catch (err) {
      console.error("Erreur suppression vente :", err);
      alert(
        err.response?.data?.message ||
          "Impossible de supprimer cette vente."
      );
    }
  };

  const statusStyle = (status) => {
    const styles = {
      "En attente": {
        color: "#b7791f",
        background: "#fff7e6",
      },
      Partiel: {
        color: "#2563eb",
        background: "#eff6ff",
      },
      Payé: {
        color: "#16834b",
        background: "#e9f8ef",
      },
    };

    return styles[status] || styles["En attente"];
  };

  const styles = {
    page: {
      padding: "24px 28px",
      color: "#26352c",
    },
    heading: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 16,
      marginBottom: 24,
    },
    subtitle: {
      color: "#87918a",
      fontSize: 14,
      marginTop: 6,
    },
    primaryButton: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      background: "#269b61",
      color: "#fff",
      border: "none",
      borderRadius: 9,
      padding: "11px 17px",
      fontWeight: 600,
      cursor: "pointer",
    },
    stats: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
      gap: 16,
      marginBottom: 24,
    },
    statCard: {
      background: "#fff",
      border: "1px solid #edf0ed",
      borderRadius: 12,
      padding: 20,
    },
    statLabel: {
      color: "#87918a",
      fontSize: 13,
      marginBottom: 12,
    },
    statValue: {
      fontSize: 22,
      fontWeight: 700,
      color: "#26352c",
    },
    panel: {
      background: "#fff",
      border: "1px solid #edf0ed",
      borderRadius: 12,
      overflow: "hidden",
    },
    toolbar: {
      padding: 18,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 12,
      borderBottom: "1px solid #edf0ed",
    },
    search: {
      display: "flex",
      alignItems: "center",
      gap: 9,
      border: "1px solid #e4e9e5",
      borderRadius: 8,
      padding: "9px 12px",
      width: "min(100%, 330px)",
    },
    inputSearch: {
      border: "none",
      outline: "none",
      width: "100%",
      fontSize: 14,
    },
    tableWrap: {
      width: "100%",
      overflowX: "auto",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: 850,
    },
    th: {
      background: "#f8faf8",
      color: "#7d8980",
      fontSize: 12,
      fontWeight: 600,
      textAlign: "left",
      padding: "14px 16px",
      whiteSpace: "nowrap",
    },
    td: {
      padding: "15px 16px",
      borderTop: "1px solid #edf0ed",
      fontSize: 13,
      whiteSpace: "nowrap",
    },
    iconButton: {
      border: "none",
      background: "#f4f7f4",
      borderRadius: 7,
      padding: 8,
      cursor: "pointer",
      color: "#53645a",
      marginRight: 6,
    },
    modalOverlay: {
      position: "fixed",
      inset: 0,
      background: "rgba(20, 35, 25, 0.48)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: 16,
      zIndex: 1000,
    },
    modal: {
      background: "#fff",
      borderRadius: 14,
      width: "min(100%, 720px)",
      maxHeight: "90vh",
      overflowY: "auto",
      padding: 24,
      boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
    },
    formGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: 15,
    },
    field: {
      display: "flex",
      flexDirection: "column",
      gap: 7,
    },
    label: {
      fontSize: 13,
      fontWeight: 600,
      color: "#46554b",
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      border: "1px solid #dfe6e0",
      borderRadius: 8,
      padding: "11px 12px",
      fontSize: 14,
      outlineColor: "#269b61",
      background: "#fff",
    },
    modalActions: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 10,
      marginTop: 22,
    },
    secondaryButton: {
      background: "#f2f5f2",
      border: "none",
      borderRadius: 8,
      padding: "11px 17px",
      cursor: "pointer",
      color: "#53645a",
    },
    error: {
      background: "#fff0f0",
      color: "#bd3333",
      borderRadius: 8,
      padding: 12,
      marginBottom: 16,
      fontSize: 13,
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.heading}>
        <div>
          <h2 style={{ margin: 0, fontSize: 23 }}>Gestion des ventes</h2>
          <p style={styles.subtitle}>
            Suivez les ventes de riz et les paiements de vos clients.
          </p>
        </div>

        <button style={styles.primaryButton} onClick={openCreateModal}>
          <Plus size={18} />
          Nouvelle vente
        </button>
      </div>

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <p style={styles.statLabel}>Nombre de ventes</p>
          <div style={styles.statValue}>
            <ShoppingCart size={19} color="#269b61" /> {stats.total}
          </div>
        </div>

        <div style={styles.statCard}>
          <p style={styles.statLabel}>Chiffre d'affaires</p>
          <div style={styles.statValue}>
            <CircleDollarSign size={19} color="#269b61" />{" "}
            {formatMoney(stats.ca)}
          </div>
        </div>

        <div style={styles.statCard}>
          <p style={styles.statLabel}>Montant encaissé</p>
          <div style={styles.statValue}>
            <Wallet size={19} color="#269b61" />{" "}
            {formatMoney(stats.paye)}
          </div>
        </div>

        <div style={styles.statCard}>
          <p style={styles.statLabel}>Reste à encaisser</p>
          <div style={styles.statValue}>
            <Clock size={19} color="#d69b30" />{" "}
            {formatMoney(resteAPayer)}
          </div>
        </div>
      </div>

      <div style={styles.panel}>
        <div style={styles.toolbar}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>Liste des ventes</h3>
            <p style={{ ...styles.subtitle, marginBottom: 0 }}>
              {filteredVentes.length} vente(s) trouvée(s)
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={styles.search}>
              <Search size={17} color="#87918a" />
              <input
                style={styles.inputSearch}
                placeholder="Rechercher une vente..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <button
              style={styles.iconButton}
              onClick={fetchData}
              title="Actualiser"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {error && !modalOpen && (
          <div style={{ ...styles.error, margin: 16 }}>{error}</div>
        )}

        {loading ? (
          <p style={{ padding: 25, textAlign: "center", color: "#87918a" }}>
            Chargement des ventes...
          </p>
        ) : filteredVentes.length === 0 ? (
          <div style={{ padding: 45, textAlign: "center", color: "#87918a" }}>
            <ShoppingCart size={35} />
            <p>Aucune vente trouvée.</p>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "Client",
                    "Cultivateur",
                    "Date",
                    "Quantité",
                    "Montant total",
                    "Payé",
                    "Statut",
                    "Actions",
                  ].map((heading) => (
                    <th style={styles.th} key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredVentes.map((vente) => (
                  <tr key={vente._id}>
                    <td style={styles.td}>
                      <strong>{vente.client}</strong>
                      <div style={{ color: "#929a94", fontSize: 11 }}>
                        {vente.telephoneClient || "Sans téléphone"}
                      </div>
                    </td>

                    <td style={styles.td}>
                      {vente.cultivateur
                        ? `${vente.cultivateur.nom || ""} ${
                            vente.cultivateur.prenom || ""
                          }`
                        : "—"}
                    </td>

                    <td style={styles.td}>{formatDate(vente.dateVente)}</td>

                    <td style={styles.td}>
                      {vente.quantite} {vente.unite || "kg"}
                    </td>

                    <td style={styles.td}>
                      <strong>{formatMoney(vente.montantTotal)}</strong>
                    </td>

                    <td style={styles.td}>
                      {formatMoney(vente.montantPaye)}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...statusStyle(vente.statutPaiement),
                          padding: "5px 9px",
                          borderRadius: 20,
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {vente.statutPaiement}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <button
                        style={styles.iconButton}
                        onClick={() => openEditModal(vente)}
                        title="Modifier"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        style={{
                          ...styles.iconButton,
                          color: "#dc5555",
                        }}
                        onClick={() => handleDelete(vente._id)}
                        title="Supprimer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          style={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalOpen(false);
            }
          }}
        >
          <div style={styles.modal}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 22,
              }}
            >
              <div>
                <h3 style={{ margin: 0 }}>
                  {editingId ? "Modifier la vente" : "Nouvelle vente"}
                </h3>
                <p style={styles.subtitle}>
                  Renseignez les informations de la transaction.
                </p>
              </div>

              <button
                style={styles.iconButton}
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
              >
                <X size={19} />
              </button>
            </div>

            {error && (
              <div style={styles.error}>
                <AlertCircle
                  size={15}
                  style={{ verticalAlign: "middle", marginRight: 6 }}
                />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>Cultivateur *</label>
                  <select
                    style={styles.input}
                    name="cultivateur"
                    value={form.cultivateur}
                    onChange={handleChange}
                    required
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
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Récolte *</label>
                  <select
                    style={styles.input}
                    name="recolte"
                    value={form.recolte}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Sélectionner une récolte</option>
                    {recoltes.map((recolte) => (
                      <option key={recolte._id} value={recolte._id}>
                        {recolte.cultivateur
                          ? `${recolte.cultivateur.nom} ${recolte.cultivateur.prenom} - `
                          : ""}
                        {formatDate(recolte.dateRecolte)} -{" "}
                        {recolte.quantite} {recolte.unite || "kg"}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Nom du client *</label>
                  <input
                    style={styles.input}
                    name="client"
                    value={form.client}
                    onChange={handleChange}
                    placeholder="Nom du client"
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Téléphone du client</label>
                  <input
                    style={styles.input}
                    name="telephoneClient"
                    value={form.telephoneClient}
                    onChange={handleChange}
                    placeholder="034 XX XXX XX"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Date de vente *</label>
                  <input
                    style={styles.input}
                    type="date"
                    name="dateVente"
                    value={form.dateVente}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Unité</label>
                  <select
                    style={styles.input}
                    name="unite"
                    value={form.unite}
                    onChange={handleChange}
                  >
                    <option value="kg">Kilogramme (kg)</option>
                    <option value="tonne">Tonne</option>
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Quantité *</label>
                  <input
                    style={styles.input}
                    type="number"
                    name="quantite"
                    value={form.quantite}
                    onChange={handleChange}
                    min="0.01"
                    step="0.01"
                    placeholder="Ex : 500"
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Prix unitaire (Ar) *</label>
                  <input
                    style={styles.input}
                    type="number"
                    name="prixUnitaire"
                    value={form.prixUnitaire}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    placeholder="Ex : 3000"
                    required
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Montant total</label>
                  <input
                    style={{
                      ...styles.input,
                      background: "#f4f8f5",
                      fontWeight: 700,
                    }}
                    value={formatMoney(montantTotal)}
                    readOnly
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Montant déjà payé (Ar)</label>
                  <input
                    style={styles.input}
                    type="number"
                    name="montantPaye"
                    value={form.montantPaye}
                    onChange={handleChange}
                    min="0"
                    max={montantTotal}
                    step="1"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Reste à payer</label>
                  <input
                    style={{
                      ...styles.input,
                      background: "#fff8e9",
                      fontWeight: 700,
                    }}
                    value={formatMoney(resteForm)}
                    readOnly
                  />
                </div>

                <div style={{ ...styles.field, gridColumn: "1 / -1" }}>
                  <label style={styles.label}>Description</label>
                  <textarea
                    style={{
                      ...styles.input,
                      minHeight: 75,
                      resize: "vertical",
                    }}
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Informations complémentaires..."
                  />
                </div>
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  style={styles.primaryButton}
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                    ? "Enregistrer les modifications"
                    : "Enregistrer la vente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Ventes;

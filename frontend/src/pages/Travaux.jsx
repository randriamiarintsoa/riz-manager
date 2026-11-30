
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Sprout,
  Users,
  Wallet,
  CalendarDays,
  Utensils,
  MapPin,
  Calculator,
  Truck,
  AlertCircle,
} from "lucide-react";

import api from "../services/api";

const TARIF_DEFAUT = 6000;

const PERIODES = [
  {
    value: "Manetsa",
    label: "Manetsa",
    types: [
      "Asa tany",
      "Manala songo",
      "Mandragy",
      "Miosy",
      "Miavotra",
      "Mitaona ketsa",
      "Manetsa",
    ],
  },
  {
    value: "Mihava vary",
    label: "Mihava vary",
    types: ["Mihava vary"],
  },
  {
    value: "Mampiakatra vokatra",
    label: "Mampiakatra vokatra",
    types: ["Mandidy", "Mifehy", "Mitaona vary", "Mively"],
  },
  {
    value: "Deplacement",
    label: "Déplacement",
    types: ["Déplacement"],
  },
];

const getArray = (response) => {
  const data = response?.data?.data ?? response?.data;
  return Array.isArray(data) ? data : [];
};

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString("fr-FR")} Ar`;

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });

const emptyForm = () => ({
  parcelle: "",
  periode: "Manetsa",
  type: "Asa tany",
  description: "",
  date: today(),
  nombreTravailleurs: "",
  nombreTravailleursCalcule: 0,
  tarifJournalier: TARIF_DEFAUT,
  nourritures: [],
  fraisDeplacement: 0,
});

export default function Travaux() {
  const [travaux, setTravaux] = useState([]);
  const [parcelles, setParcelles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [workersTouched, setWorkersTouched] = useState(false);
  const [calculLoading, setCalculLoading] = useState(false);
  const [calculError, setCalculError] = useState("");
  const [error, setError] = useState("");

  // Récupérer les travaux et les parcelles
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [travauxResponse, parcellesResponse] = await Promise.all([
        api.get("/travaux"),
        api.get("/parcelles"),
      ]);

      setTravaux(getArray(travauxResponse));
      setParcelles(getArray(parcellesResponse));
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
          "Impossible de charger les données."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Types de travaux disponibles selon la période
  const periodeSelectionnee = PERIODES.find(
    (periode) => periode.value === form.periode
  );

  const typesDisponibles = periodeSelectionnee?.types || [];

  // Prévisualiser le nombre de travailleurs depuis le backend
  useEffect(() => {
    if (!modalOpen || !form.parcelle || !form.type) {
      setCalculError("");
      return;
    }

    let active = true;

    const calculer = async () => {
      try {
        setCalculLoading(true);
        setCalculError("");

        const response = await api.get("/travaux/calculer", {
          params: {
            parcelle: form.parcelle,
            type: form.type,
          },
        });

        if (!active) return;

        const resultat = response.data.data;

        setForm((previous) => ({
          ...previous,
          nombreTravailleursCalcule: resultat.nombreTravailleurs,
          nombreTravailleurs: workersTouched
            ? previous.nombreTravailleurs
            : resultat.nombreTravailleurs,
        }));
      } catch (err) {
        if (!active) return;

        setCalculError(
          err.response?.data?.message ||
            "Impossible de calculer les travailleurs pour cette parcelle."
        );
      } finally {
        if (active) setCalculLoading(false);
      }
    };

    calculer();

    return () => {
      active = false;
    };
  }, [
    modalOpen,
    form.parcelle,
    form.type,
    workersTouched,
  ]);

  // Recherche
  const filteredTravaux = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return travaux;

    return travaux.filter((travail) => {
      const parcelle = travail.parcelle?.nom || "";
      const type = travail.type || "";
      const periode = travail.periode || "";
      const description = travail.description || "";

      return [parcelle, type, periode, description].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [travaux, search]);

  // Statistiques
  const statistiques = useMemo(() => {
    return {
      total: travaux.length,
      travailleurs: travaux.reduce(
        (total, item) =>
          total + Number(item.nombreTravailleurs || 0),
        0
      ),
      depenses: travaux.reduce(
        (total, item) => total + Number(item.montantTotal || 0),
        0
      ),
      salaires: travaux.reduce(
        (total, item) => total + Number(item.montantSalaires || 0),
        0
      ),
    };
  }, [travaux]);

  const montantNourritures = form.nourritures.reduce(
    (total, nourriture) =>
      total +
      Number(nourriture.quantiteParPersonne || 0) *
        Number(form.nombreTravailleurs || 0) *
        Number(nourriture.prixUnitaire || 0),
    0
  );

  const montantSalaires =
    Number(form.nombreTravailleurs || 0) *
    Number(form.tarifJournalier || 0);

  const montantTotal =
    montantSalaires +
    montantNourritures +
    Number(form.fraisDeplacement || 0);

  // Ouvrir le formulaire de création
  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm());
    setWorkersTouched(false);
    setCalculError("");
    setError("");
    setModalOpen(true);
  };

  // Ouvrir le formulaire de modification
  const openEditModal = (travail) => {
    setEditingId(travail._id);

    setForm({
      parcelle: travail.parcelle?._id || travail.parcelle || "",
      periode: travail.periode,
      type: travail.type,
      description: travail.description || "",
      date: travail.date
        ? new Date(travail.date).toISOString().slice(0, 10)
        : today(),
      nombreTravailleurs: travail.nombreTravailleurs ?? 0,
      nombreTravailleursCalcule:
        travail.nombreTravailleursCalcule ??
        travail.nombreTravailleurs ??
        0,
      tarifJournalier: travail.tarifJournalier ?? TARIF_DEFAUT,
      nourritures: (travail.nourritures || []).map((item) => ({
        nom: item.nom || "",
        quantiteParPersonne: item.quantiteParPersonne || 0,
        unite: item.unite || "kapoka",
        prixUnitaire: item.prixUnitaire || 0,
      })),
      fraisDeplacement: travail.fraisDeplacement || 0,
    });

    // Conserver le nombre enregistré pendant le chargement du calcul
    setWorkersTouched(true);
    setCalculError("");
    setError("");
    setModalOpen(true);
  };

  // Modifier les champs du formulaire
  const handleChange = (event) => {
    const { name, value } = event.target;

    if (name === "parcelle") {
      setWorkersTouched(false);
      setForm((previous) => ({ ...previous, parcelle: value }));
      return;
    }

    if (name === "periode") {
      const nouvellePeriode = PERIODES.find(
        (periode) => periode.value === value
      );

      setWorkersTouched(false);
      setForm((previous) => ({
        ...previous,
        periode: value,
        type: nouvellePeriode?.types[0] || "",
      }));
      return;
    }

    if (name === "type") {
      setWorkersTouched(false);
      setForm((previous) => ({ ...previous, type: value }));
      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Modification manuelle du nombre de travailleurs
  const handleWorkersChange = (value) => {
    setWorkersTouched(true);

    setForm((previous) => ({
      ...previous,
      nombreTravailleurs: value,
    }));
  };

  // Ajouter une nourriture
  const addNourriture = () => {
    setForm((previous) => ({
      ...previous,
      nourritures: [
        ...previous.nourritures,
        {
          nom: "",
          quantiteParPersonne: 1,
          unite: "kapoka",
          prixUnitaire: 0,
        },
      ],
    }));
  };

  // Modifier une nourriture
  const updateNourriture = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      nourritures: previous.nourritures.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  // Supprimer une nourriture
  const removeNourriture = (index) => {
    setForm((previous) => ({
      ...previous,
      nourritures: previous.nourritures.filter(
        (_, i) => i !== index
      ),
    }));
  };

  // Enregistrer ou modifier un travail
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.parcelle || !form.type || !form.periode) {
      setError("Veuillez remplir les champs obligatoires.");
      return;
    }

    if (form.nombreTravailleurs === "" ||
        Number(form.nombreTravailleurs) < 0) {
      setError("Veuillez saisir un nombre de travailleurs valide.");
      return;
    }

    if (form.nourritures.some((item) => !item.nom.trim())) {
      setError("Veuillez renseigner le nom de chaque nourriture.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const payload = {
        parcelle: form.parcelle,
        periode: form.periode,
        type: form.type,
        description: form.description,
        date: form.date,
        nombreTravailleurs: Number(form.nombreTravailleurs),
        tarifJournalier: Number(form.tarifJournalier),
        nourritures: form.nourritures.map((item) => ({
          nom: item.nom,
          quantiteParPersonne: Number(item.quantiteParPersonne || 0),
          unite: item.unite,
          prixUnitaire: Number(item.prixUnitaire || 0),
        })),
        fraisDeplacement: Number(form.fraisDeplacement || 0),
      };

      if (editingId) {
        await api.put(`/travaux/${editingId}`, payload);
      } else {
        await api.post("/travaux", payload);
      }

      setModalOpen(false);
      setEditingId(null);
      await fetchData();
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
          "Une erreur est survenue pendant l'enregistrement."
      );
    } finally {
      setSaving(false);
    }
  };

  // Supprimer un travail
  const handleDelete = async (id) => {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer ce travail agricole ?"
    );

    if (!confirmation) return;

    try {
      await api.delete(`/travaux/${id}`);
      await fetchData();
    } catch (err) {
      console.error(err);
      alert(
        err.response?.data?.message ||
          "Impossible de supprimer ce travail."
      );
    }
  };

  const styles = {
    page: {
      padding: "24px 28px",
      color: "#26352b",
      minHeight: "100%",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 16,
      flexWrap: "wrap",
      marginBottom: 24,
    },
    heading: {
      margin: 0,
      fontSize: 24,
      fontWeight: 700,
      color: "#203b2b",
    },
    subtitle: {
      color: "#849087",
      fontSize: 13,
      marginTop: 7,
    },
    primaryButton: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      border: "none",
      borderRadius: 9,
      padding: "11px 16px",
      background: "#269b61",
      color: "#fff",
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
      padding: 18,
      display: "flex",
      alignItems: "center",
      gap: 14,
    },
    statIcon: {
      width: 44,
      height: 44,
      borderRadius: 11,
      background: "#eaf6ef",
      color: "#269b61",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    statLabel: {
      color: "#859087",
      fontSize: 12,
      marginBottom: 6,
    },
    statValue: {
      color: "#26352b",
      fontSize: 20,
      fontWeight: 700,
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
      gap: 12,
      flexWrap: "wrap",
      borderBottom: "1px solid #edf0ed",
    },
    search: {
      display: "flex",
      alignItems: "center",
      gap: 9,
      border: "1px solid #e6ebe6",
      borderRadius: 8,
      padding: "10px 12px",
      width: "min(100%, 330px)",
      color: "#849087",
    },
    tableWrap: {
      overflowX: "auto",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: 950,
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
      borderTop: "1px solid #f0f2f0",
      fontSize: 13,
      color: "#46534a",
      whiteSpace: "nowrap",
    },
    modalOverlay: {
      position: "fixed",
      inset: 0,
      background: "rgba(20, 35, 25, 0.48)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    },
    modal: {
      background: "#fff",
      borderRadius: 14,
      width: "min(850px, 100%)",
      maxHeight: "92vh",
      overflowY: "auto",
      boxShadow: "0 20px 60px rgba(0,0,0,0.18)",
    },
    modalHeader: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "20px 24px",
      borderBottom: "1px solid #edf0ed",
    },
    modalBody: {
      padding: 24,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: 700,
      color: "#294633",
      margin: "22px 0 14px",
      display: "flex",
      alignItems: "center",
      gap: 8,
    },
    fieldGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: 16,
    },
    field: {
      display: "flex",
      flexDirection: "column",
      gap: 7,
    },
    label: {
      color: "#58645b",
      fontSize: 12,
      fontWeight: 600,
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      border: "1px solid #dfe6df",
      borderRadius: 8,
      padding: "11px 12px",
      color: "#29372e",
      fontSize: 13,
      outlineColor: "#269b61",
      background: "#fff",
    },
    calculated: {
      background: "#f0f8f3",
      border: "1px solid #d8ebde",
      borderRadius: 10,
      padding: 16,
      marginTop: 16,
    },
    summary: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
      gap: 12,
      marginTop: 18,
    },
    summaryItem: {
      background: "#f8faf8",
      padding: 13,
      borderRadius: 9,
    },
    foodCard: {
      border: "1px solid #edf0ed",
      borderRadius: 10,
      padding: 14,
      marginBottom: 12,
    },
    footer: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 10,
      padding: "16px 24px",
      borderTop: "1px solid #edf0ed",
      position: "sticky",
      bottom: 0,
      background: "#fff",
    },
    secondaryButton: {
      border: "1px solid #dfe6df",
      background: "#fff",
      color: "#59665d",
      borderRadius: 8,
      padding: "10px 16px",
      cursor: "pointer",
      fontWeight: 600,
    },
    actionButton: {
      border: "none",
      background: "transparent",
      cursor: "pointer",
      padding: 6,
      color: "#68766c",
    },
  };

  const fieldStyle = styles.field;
  const inputStyle = styles.input;

  return (
    <div style={styles.page}>
      {/* En-tête */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Travaux agricoles</h1>
          <p style={styles.subtitle}>
            Gestion des activités agricoles, des travailleurs et des dépenses
          </p>
        </div>

        <button
          type="button"
          style={styles.primaryButton}
          onClick={openCreateModal}
        >
          <Plus size={18} />
          Nouveau travail
        </button>
      </div>

      {/* Statistiques */}
      <div style={styles.stats}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Sprout size={21} />
          </div>
          <div>
            <div style={styles.statLabel}>Travaux enregistrés</div>
            <div style={styles.statValue}>{statistiques.total}</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Users size={21} />
          </div>
          <div>
            <div style={styles.statLabel}>Total travailleurs</div>
            <div style={styles.statValue}>
              {formatNumber(statistiques.travailleurs)}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Wallet size={21} />
          </div>
          <div>
            <div style={styles.statLabel}>Dépenses totales</div>
            <div style={styles.statValue}>
              {formatMoney(statistiques.depenses)}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <CalendarDays size={21} />
          </div>
          <div>
            <div style={styles.statLabel}>Dépenses en salaires</div>
            <div style={styles.statValue}>
              {formatMoney(statistiques.salaires)}
            </div>
          </div>
        </div>
      </div>

      {/* Historique */}
      <div style={styles.panel}>
        <div style={styles.toolbar}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, color: "#294633" }}>
              Historique des travaux
            </h3>
            <p style={{ margin: "5px 0 0", color: "#8a958c", fontSize: 12 }}>
              {filteredTravaux.length} travail(aux) trouvé(s)
            </p>
          </div>

          <div style={styles.search}>
            <Search size={17} />
            <input
              type="text"
              placeholder="Rechercher une parcelle, un travail..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              style={{
                border: "none",
                outline: "none",
                width: "100%",
                fontSize: 13,
                background: "transparent",
              }}
            />
          </div>

          <button
            type="button"
            onClick={fetchData}
            style={styles.secondaryButton}
            title="Actualiser"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {error && !modalOpen && (
          <div
            style={{
              padding: 14,
              color: "#b42318",
              background: "#fff2f0",
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 40, textAlign: "center", color: "#849087" }}>
            Chargement des travaux...
          </div>
        ) : filteredTravaux.length === 0 ? (
          <div style={{ padding: 50, textAlign: "center", color: "#849087" }}>
            <Sprout size={34} style={{ marginBottom: 10, opacity: 0.5 }} />
            <p style={{ margin: 0 }}>
              {search
                ? "Aucun travail ne correspond à votre recherche."
                : "Aucun travail agricole enregistré."}
            </p>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>DATE</th>
                  <th style={styles.th}>PARCELLE</th>
                  <th style={styles.th}>PÉRIODE</th>
                  <th style={styles.th}>TYPE DE TRAVAIL</th>
                  <th style={styles.th}>TRAVAILLEURS</th>
                  <th style={styles.th}>SALAIRES</th>
                  <th style={styles.th}>NOURRITURES</th>
                  <th style={styles.th}>TOTAL</th>
                  <th style={styles.th}>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredTravaux.map((travail) => (
                  <tr key={travail._id}>
                    <td style={styles.td}>
                      {travail.date
                        ? new Date(travail.date).toLocaleDateString("fr-FR")
                        : "—"}
                    </td>

                    <td style={styles.td}>
                      <div style={{ fontWeight: 600, color: "#304b37" }}>
                        {travail.parcelle?.nom || "Parcelle supprimée"}
                      </div>
                      {travail.parcelle && (
                        <small style={{ color: "#8a958c" }}>
                          {travail.parcelle.superficie}{" "}
                          {travail.parcelle.unite}
                        </small>
                      )}
                    </td>

                    <td style={styles.td}>{travail.periode}</td>

                    <td style={styles.td}>{travail.type}</td>

                    <td style={styles.td}>
                      <strong>
                        {formatNumber(travail.nombreTravailleurs)}
                      </strong>
                      {travail.travailleursModifies && (
                        <span
                          title={`Calcul initial : ${travail.nombreTravailleursCalcule}`}
                          style={{
                            marginLeft: 6,
                            color: "#b7791f",
                            fontSize: 11,
                          }}
                        >
                          *
                        </span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {formatMoney(travail.montantSalaires)}
                    </td>

                    <td style={styles.td}>
                      {formatMoney(travail.montantNourritures)}
                    </td>

                    <td style={{ ...styles.td, fontWeight: 700, color: "#269b61" }}>
                      {formatMoney(travail.montantTotal)}
                    </td>

                    <td style={styles.td}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          style={styles.actionButton}
                          onClick={() => openEditModal(travail)}
                          title="Modifier"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          style={{ ...styles.actionButton, color: "#d14d4d" }}
                          onClick={() => handleDelete(travail._id)}
                          title="Supprimer"
                        >
                          <Trash2 size={17} />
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

      {/* Modal de création / modification */}
      {modalOpen && (
        <div
          style={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 19, color: "#294633" }}>
                  {editingId ? "Modifier le travail" : "Nouveau travail"}
                </h2>
                <p style={{ margin: "5px 0 0", color: "#89948b", fontSize: 12 }}>
                  Informations sur l'activité agricole
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                style={styles.actionButton}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={styles.modalBody}>
                {error && (
                  <div
                    style={{
                      background: "#fff2f0",
                      color: "#b42318",
                      padding: 12,
                      borderRadius: 8,
                      fontSize: 13,
                      marginBottom: 16,
                    }}
                  >
                    <AlertCircle
                      size={16}
                      style={{ verticalAlign: "middle", marginRight: 6 }}
                    />
                    {error}
                  </div>
                )}

                {/* Informations générales */}
                <h3 style={{ ...styles.sectionTitle, marginTop: 0 }}>
                  <Sprout size={18} />
                  Informations générales
                </h3>

                <div style={styles.fieldGrid}>
                  <div style={fieldStyle}>
                    <label style={styles.label}>Parcelle *</label>
                    <select
                      name="parcelle"
                      value={form.parcelle}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    >
                      <option value="">Sélectionner une parcelle</option>
                      {parcelles.map((parcelle) => (
                        <option key={parcelle._id} value={parcelle._id}>
                          {parcelle.nom} — {parcelle.superficie}{" "}
                          {parcelle.unite}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={fieldStyle}>
                    <label style={styles.label}>Date du travail *</label>
                    <input
                      type="date"
                      name="date"
                      value={form.date}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div style={fieldStyle}>
                    <label style={styles.label}>Période agricole *</label>
                    <select
                      name="periode"
                      value={form.periode}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    >
                      {PERIODES.map((periode) => (
                        <option key={periode.value} value={periode.value}>
                          {periode.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={fieldStyle}>
                    <label style={styles.label}>Type de travail *</label>
                    <select
                      name="type"
                      value={form.type}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    >
                      {typesDisponibles.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ ...fieldStyle, marginTop: 16 }}>
                  <label style={styles.label}>Description / Observation</label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Ajouter une observation sur le travail..."
                    style={{
                      ...inputStyle,
                      resize: "vertical",
                      fontFamily: "inherit",
                    }}
                  />
                </div>

                {/* Travailleurs */}
                <h3 style={styles.sectionTitle}>
                  <Users size={18} />
                  Gestion des travailleurs
                </h3>

                <div style={styles.calculated}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      color: "#24794d",
                      fontWeight: 700,
                      fontSize: 13,
                      marginBottom: 12,
                    }}
                  >
                    <Calculator size={17} />
                    Calcul automatique selon la grille de référence
                  </div>

                  {calculLoading ? (
                    <p style={{ margin: 0, color: "#849087", fontSize: 13 }}>
                      Calcul des travailleurs...
                    </p>
                  ) : calculError ? (
                    <p style={{ margin: 0, color: "#b42318", fontSize: 13 }}>
                      {calculError}
                    </p>
                  ) : (
                    <p style={{ margin: 0, color: "#58665c", fontSize: 13 }}>
                      Nombre de référence :{" "}
                      <strong>
                        {formatNumber(form.nombreTravailleursCalcule)}
                      </strong>{" "}
                      travailleurs
                    </p>
                  )}
                </div>

                <div style={{ ...styles.fieldGrid, marginTop: 16 }}>
                  <div style={fieldStyle}>
                    <label style={styles.label}>
                      Nombre réel de travailleurs *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.nombreTravailleurs}
                      onChange={(event) =>
                        handleWorkersChange(event.target.value)
                      }
                      required
                      style={inputStyle}
                    />
                    <small style={{ color: "#89948b", fontSize: 11 }}>
                      Modifiable selon les besoins réels du travail.
                    </small>
                  </div>

                  <div style={fieldStyle}>
                    <label style={styles.label}>
                      Tarif journalier par travailleur (Ar)
                    </label>
                    <input
                      type="number"
                      min="0"
                      name="tarifJournalier"
                      value={form.tarifJournalier}
                      onChange={handleChange}
                      required
                      style={inputStyle}
                    />
                  </div>
                </div>

                {workersTouched &&
                  Number(form.nombreTravailleurs) !==
                    Number(form.nombreTravailleursCalcule) && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 11,
                        borderRadius: 8,
                        background: "#fff8e8",
                        color: "#93651b",
                        fontSize: 12,
                      }}
                    >
                      <AlertCircle
                        size={15}
                        style={{ verticalAlign: "middle", marginRight: 6 }}
                      />
                      Le nombre réel diffère du calcul de référence. Cette
                      modification sera conservée dans l'historique.
                    </div>
                  )}

                {/* Nourritures */}
                <h3 style={styles.sectionTitle}>
                  <Utensils size={18} />
                  Nourritures des travailleurs
                </h3>

                {form.nourritures.map((item, index) => (
                  <div key={index} style={styles.foodCard}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <strong style={{ fontSize: 13, color: "#435449" }}>
                        Nourriture {index + 1}
                      </strong>

                      <button
                        type="button"
                        onClick={() => removeNourriture(index)}
                        style={{
                          ...styles.actionButton,
                          color: "#d14d4d",
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div style={styles.fieldGrid}>
                      <div style={fieldStyle}>
                        <label style={styles.label}>Nom du produit</label>
                        <input
                          value={item.nom}
                          onChange={(event) =>
                            updateNourriture(index, "nom", event.target.value)
                          }
                          placeholder="Ex : Riz"
                          required
                          style={inputStyle}
                        />
                      </div>

                      <div style={fieldStyle}>
                        <label style={styles.label}>
                          Quantité par personne
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.quantiteParPersonne}
                          onChange={(event) =>
                            updateNourriture(
                              index,
                              "quantiteParPersonne",
                              event.target.value
                            )
                          }
                          style={inputStyle}
                        />
                      </div>

                      <div style={fieldStyle}>
                        <label style={styles.label}>Unité</label>
                        <input
                          value={item.unite}
                          onChange={(event) =>
                            updateNourriture(index, "unite", event.target.value)
                          }
                          placeholder="kapoka, kg, litre..."
                          style={inputStyle}
                        />
                      </div>

                      <div style={fieldStyle}>
                        <label style={styles.label}>
                          Prix unitaire (Ar)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={item.prixUnitaire}
                          onChange={(event) =>
                            updateNourriture(
                              index,
                              "prixUnitaire",
                              event.target.value
                            )
                          }
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <p
                      style={{
                        color: "#269b61",
                        fontSize: 12,
                        margin: "12px 0 0",
                      }}
                    >
                      Quantité totale estimée :{" "}
                      <strong>
                        {formatNumber(
                          Number(item.quantiteParPersonne || 0) *
                            Number(form.nombreTravailleurs || 0)
                        )}{" "}
                        {item.unite}
                      </strong>
                    </p>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addNourriture}
                  style={{
                    ...styles.secondaryButton,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                  }}
                >
                  <Plus size={15} />
                  Ajouter une nourriture
                </button>

                {/* Déplacement */}
                <h3 style={styles.sectionTitle}>
                  <Truck size={18} />
                  Frais de déplacement
                </h3>

                <div style={fieldStyle}>
                  <label style={styles.label}>
                    Montant des frais de déplacement (Ar)
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="fraisDeplacement"
                    value={form.fraisDeplacement}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                </div>

                {/* Résumé des dépenses */}
                <h3 style={styles.sectionTitle}>
                  <Wallet size={18} />
                  Résumé des dépenses
                </h3>

                <div style={styles.summary}>
                  <div style={styles.summaryItem}>
                    <div style={styles.statLabel}>Salaires</div>
                    <strong>{formatMoney(montantSalaires)}</strong>
                  </div>

                  <div style={styles.summaryItem}>
                    <div style={styles.statLabel}>Nourritures</div>
                    <strong>{formatMoney(montantNourritures)}</strong>
                  </div>

                  <div style={styles.summaryItem}>
                    <div style={styles.statLabel}>Déplacement</div>
                    <strong>
                      {formatMoney(form.fraisDeplacement)}
                    </strong>
                  </div>

                  <div
                    style={{
                      ...styles.summaryItem,
                      background: "#eaf6ef",
                      color: "#24794d",
                    }}
                  >
                    <div style={styles.statLabel}>Dépense totale</div>
                    <strong style={{ fontSize: 17 }}>
                      {formatMoney(montantTotal)}
                    </strong>
                  </div>
                </div>

                <p
                  style={{
                    color: "#89948b",
                    fontSize: 11,
                    marginTop: 12,
                    lineHeight: 1.6,
                  }}
                >
                  Les montants affichés sont des estimations calculées à partir
                  du nombre réel de travailleurs. Le backend effectue le calcul
                  définitif lors de l'enregistrement.
                </p>
              </div>

              <div style={styles.footer}>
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
                  style={{
                    ...styles.primaryButton,
                    opacity: saving ? 0.7 : 1,
                  }}
                  disabled={saving || calculLoading || !!calculError}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Enregistrer le travail"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

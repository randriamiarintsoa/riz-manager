
const mongoose = require("mongoose");

const venteSchema = new mongoose.Schema(
  {
    cooperativeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cooperative",
      default: null,
      index: true,
    },
    cultivateur: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cultivateur",
      required: [true, "Le cultivateur est obligatoire"],
    },
    recolte: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Recolte",
      required: [true, "La récolte est obligatoire"],
    },
    client: {
      type: String,
      required: [true, "Le nom du client est obligatoire"],
      trim: true,
    },
    telephoneClient: {
      type: String,
      trim: true,
      default: "",
    },
    dateVente: {
      type: Date,
      required: [true, "La date de vente est obligatoire"],
      default: Date.now,
    },
    quantite: {
      type: Number,
      required: [true, "La quantité vendue est obligatoire"],
      min: [0.01, "La quantité doit être supérieure à zéro"],
    },
    unite: {
      type: String,
      enum: ["kg", "tonne"],
      default: "kg",
    },
    prixUnitaire: {
      type: Number,
      required: [true, "Le prix unitaire est obligatoire"],
      min: [0, "Le prix unitaire ne peut pas être négatif"],
    },
    montantTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    statutPaiement: {
      type: String,
      enum: ["En attente", "Partiel", "Payé"],
      default: "En attente",
    },
    montantPaye: {
      type: Number,
      default: 0,
      min: [0, "Le montant payé ne peut pas être négatif"],
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

// Calculer le montant total et vérifier le paiement
venteSchema.pre("validate", function () {
  if (
    Number.isFinite(this.quantite) &&
    Number.isFinite(this.prixUnitaire)
  ) {
    this.montantTotal = this.quantite * this.prixUnitaire;
  }

  if (
    !Number.isFinite(this.montantPaye) ||
    this.montantPaye < 0
  ) {
    this.invalidate(
      "montantPaye",
      "Le montant payé doit être positif ou égal à zéro"
    );
    return;
  }

  if (
    Number.isFinite(this.montantTotal) &&
    this.montantPaye > this.montantTotal
  ) {
    this.invalidate(
      "montantPaye",
      "Le montant payé ne peut pas dépasser le montant total"
    );
    return;
  }

  if (this.montantPaye === 0) {
    this.statutPaiement = "En attente";
  } else if (this.montantPaye < this.montantTotal) {
    this.statutPaiement = "Partiel";
  } else if (this.montantPaye === this.montantTotal) {
    this.statutPaiement = "Payé";
  }
});

module.exports = mongoose.model("Vente", venteSchema);

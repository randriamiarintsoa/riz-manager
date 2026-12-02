
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: [true, "Le nom est obligatoire"],
      trim: true,
    },

    prenom: {
      type: String,
      required: [true, "Le prénom est obligatoire"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "L'adresse email est obligatoire"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    motDePasse: {
      type: String,
      required: [true, "Le mot de passe est obligatoire"],
      select: false,
    },

    role: {
      type: String,
      enum: [
        "super_admin",
        "admin",
        "gestionnaire",
        "comptable",
        "cultivateur",
      ],
      default: "cultivateur",
      required: true,
    },

    cooperativeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cooperative",
      default: null,
    },

    cultivateurId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cultivateur",
      default: null,
    },

    permissions: {
      consulter: { type: Boolean, default: false },
      declarer: { type: Boolean, default: false },
      modifier: { type: Boolean, default: false },
      supprimer: { type: Boolean, default: false },
    },

    statut: {
      type: String,
      enum: ["En attente", "Actif", "Refusé", "Suspendu"],
      default: "En attente",
    },
  },
  {
    timestamps: true,
  }
);

// Vérification de la cohérence du compte
userSchema.pre("validate", function () {
  if (this.role === "super_admin" && this.cooperativeId) {
    this.invalidate(
      "cooperativeId",
      "Le Super Administrateur ne dépend d'aucune coopérative."
    );
  }

  if (
    this.role !== "super_admin" &&
    !this.cooperativeId
  ) {
    this.invalidate(
      "cooperativeId",
      "Une coopérative est obligatoire pour cet utilisateur."
    );
  }

  if (
    this.role === "cultivateur" &&
    this.cultivateurId &&
    !this.cooperativeId
  ) {
    this.invalidate(
      "cultivateurId",
      "Le cultivateur doit être associé à une coopérative."
    );
  }
});

module.exports = mongoose.model("User", userSchema);

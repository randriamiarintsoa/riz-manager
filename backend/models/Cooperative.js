
const mongoose = require("mongoose");

const cooperativeSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: [true, "Le nom de la coopérative est obligatoire"],
      trim: true,
    },

    adresse: {
      type: String,
      trim: true,
      default: "",
    },

    telephone: {
      type: String,
      trim: true,
      default: "",
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },

    responsable: {
      type: String,
      trim: true,
      default: "",
    },

    statut: {
      type: String,
      enum: ["Active", "Suspendue"],
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Cooperative", cooperativeSchema);

const mongoose = require("mongoose");

const recolteSchema = new mongoose.Schema(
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

    parcelle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Parcelle",
      required: [true, "La parcelle est obligatoire"],
    },

    campagne: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Campagne",
      required: [true, "La campagne est obligatoire"],
    },

    dateRecolte: {
      type: Date,
      required: [true, "La date de récolte est obligatoire"],
    },

    quantite: {
      type: Number,
      required: [true, "La quantité récoltée est obligatoire"],
      min: [0.01, "La quantité doit être supérieure à zéro"],
    },

    unite: {
      type: String,
      enum: ["kg", "tonne"],
      default: "kg",
    },

    qualite: {
      type: String,
      enum: ["Excellente", "Bonne", "Moyenne", "Faible"],
      default: "Bonne",
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Recolte", recolteSchema);

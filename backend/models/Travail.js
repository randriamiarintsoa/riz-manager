
const mongoose = require("mongoose");

// Types de travaux alimentaires
const nourritureSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: [true, "Le nom du produit est obligatoire"],
      trim: true,
    },
    quantiteParPersonne: {
      type: Number,
      default: 0,
      min: 0,
    },
    unite: {
      type: String,
      default: "kapoka",
      trim: true,
    },
    prixUnitaire: {
      type: Number,
      default: 0,
      min: 0,
    },
    quantiteTotale: {
      type: Number,
      default: 0,
      min: 0,
    },
    montantTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const travailSchema = new mongoose.Schema(
  {
    cooperativeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cooperative",
      default: null,
      index: true,
    },
    parcelle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Parcelle",
      required: [true, "La parcelle est obligatoire"],
    },

    periode: {
      type: String,
      required: [true, "La période agricole est obligatoire"],
      enum: [
        "Taniketsa sy famafazana",
        "Manetsa",
        "Mihava vary",
        "Mampiakatra vokatra",
        "Deplacement",
      ],
    },

    type: {
      type: String,
      required: [true, "Le type de travail est obligatoire"],
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    date: {
      type: Date,
      default: Date.now,
    },

    // Nombre calculé automatiquement selon la grille de référence
    nombreTravailleursCalcule: {
    type: Number,
    default: 0,
    min: 0,
  },
  
  // Nombre réellement retenu (modifiable par le responsable)
  nombreTravailleurs: {
    type: Number,
    default: 0,
    min: [0, "Le nombre de travailleurs ne peut pas être négatif"],
  },
  
  // Indique si le responsable a modifié le calcul automatique
  travailleursModifies: {
    type: Boolean,
    default: false,
  },
    tarifJournalier: {
      type: Number,
      default: 6000,
      min: [0, "Le tarif ne peut pas être négatif"],
    },

    montantSalaires: {
      type: Number,
      default: 0,
      min: 0,
    },

    nourritures: {
      type: [nourritureSchema],
      default: [],
    },

    montantNourritures: {
      type: Number,
      default: 0,
      min: 0,
    },

    fraisDeplacement: {
      type: Number,
      default: 0,
      min: 0,
    },

    montantTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Calcul automatique des dépenses avant enregistrement
travailSchema.pre("save", function () {
  this.montantSalaires =
    this.nombreTravailleurs * this.tarifJournalier;

  let totalNourritures = 0;

  this.nourritures.forEach((nourriture) => {
    nourriture.quantiteTotale =
      nourriture.quantiteParPersonne * this.nombreTravailleurs;

    nourriture.montantTotal =
      nourriture.quantiteTotale * nourriture.prixUnitaire;

    totalNourritures += nourriture.montantTotal;
  });

  this.montantNourritures = totalNourritures;

  this.montantTotal =
    this.montantSalaires +
    this.montantNourritures +
    this.fraisDeplacement;
  }
);

module.exports = mongoose.model("Travail", travailSchema);

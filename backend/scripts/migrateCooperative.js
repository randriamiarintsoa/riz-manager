
require("dotenv").config();

const mongoose = require("mongoose");

const Cooperative = require("../models/Cooperative");
const Campagne = require("../models/Campagne");
const Cultivateur = require("../models/Cultivateur");
const Parcelle = require("../models/Parcelle");
const Travail = require("../models/Travail");
const Recolte = require("../models/Recolte");
const Vente = require("../models/Vente");

const MODELS = [
  { name: "Campagnes", model: Campagne },
  { name: "Cultivateurs", model: Cultivateur },
  { name: "Parcelles", model: Parcelle },
  { name: "Travaux", model: Travail },
  { name: "Récoltes", model: Recolte },
  { name: "Ventes", model: Vente },
];

const NOM_COOPERATIVE = "Coopérative principale";

const appliquer = process.argv.includes("--apply");

const migrateCooperative = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI est absente du fichier .env");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Connexion MongoDB réussie.");
    console.log(
      appliquer ? "MODE : APPLICATION" : "MODE : SIMULATION"
    );

    let cooperative = await Cooperative.findOne({
      nom: NOM_COOPERATIVE,
    });

    if (cooperative) {
      console.log("Coopérative existante :", cooperative._id);
    } else if (appliquer) {
      cooperative = await Cooperative.create({
        nom: NOM_COOPERATIVE,
        statut: "Active",
      });

      console.log("Coopérative créée :", cooperative._id);
    } else {
      console.log(
        "La coopérative principale sera créée lors de l'application."
      );
    }

    for (const item of MODELS) {
      const filtre = {
        cooperativeId: null,
      };

      const nombre = await item.model.countDocuments(filtre);

      console.log(`${item.name} à rattacher : ${nombre}`);

      if (appliquer && nombre > 0) {
        const resultat = await item.model.updateMany(filtre, {
          $set: {
            cooperativeId: cooperative._id,
          },
        });

        console.log(
          `${item.name} modifiés : ${resultat.modifiedCount}`
        );
      }
    }

    if (!appliquer) {
      console.log("\nSimulation terminée. Aucune donnée modifiée.");
      console.log("Pour appliquer : node scripts/migrateCooperative.js --apply");
    } else {
      console.log("\nMigration terminée.");
    }
  } catch (error) {
    console.error("Erreur de migration :", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrateCooperative();

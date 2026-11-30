
const REFERENCES_TRAVAILLEURS = {
    "Asa tany": { 4: 4, 7: 7 },
    "Manala songo": { 4: 2, 7: 3 },
    "Mandragy": { 4: 4, 7: 7 },
    "Miosy": { 4: 1, 7: 3 },
    "Miavotra": { 4: 2, 7: 3 },
    "Mitaona ketsa": { 4: 1, 7: 1.5 },
    "Manetsa": { 4: 4, 7: 7 },
    "Mihava vary": { 4: 5, 7: 8 },
    "Mandidy": { 4: 3, 7: 4 },
    "Mifehy": { 4: 2, 7: 2 },
    "Mitaona vary": { 4: 2, 7: 6 },
    "Mively": { 4: 2, 7: 3 },
    "Déplacement": { 4: 9, 7: 10 },
  };
  
  const convertirEnAres = (superficie, unite) => {
    switch (unite) {
      case "are":
        return superficie;
      case "hectare":
        return superficie * 100;
      case "m²":
        return superficie / 100;
      default:
        throw new Error("Unité de superficie inconnue");
    }
  };
  
  const calculerTravailleurs = (superficie, unite, type) => {
    const surface = convertirEnAres(superficie, unite);
  
    const references = REFERENCES_TRAVAILLEURS[type];
  
    if (!references) {
      throw new Error("Type de travail inconnu : " + type);
    }
  
    if (surface < 4 || surface > 7) {
      throw new Error(
        "Le calcul automatique est disponible uniquement entre 4 et 7 ares."
      );
    }
  
    const resultat =
      references[4] +
      ((surface - 4) / 3) *
        (references[7] - references[4]);
  
    return Number(resultat.toFixed(2));
  };
  
  module.exports = {
    REFERENCES_TRAVAILLEURS,
    convertirEnAres,
    calculerTravailleurs,
  };
  
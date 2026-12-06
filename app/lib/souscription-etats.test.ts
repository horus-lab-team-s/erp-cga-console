import { describe, expect, it } from "vitest";
import { libelleEtatSouscription } from "./souscription";

// Compte rendu de réunion du 6 décembre 2026, point 1 : chaque souscription reçue en ligne
// se lit avec son état, dans les mots du cabinet.
describe("libelleEtatSouscription", () => {
  it("dit ce qui attend la direction", () => {
    expect(libelleEtatSouscription({ etat: "EN_ATTENTE_PAIEMENT", ouvre_un_acces: true })).toBe("En attente de paiement");
    expect(libelleEtatSouscription({ etat: "PAYEE", ouvre_un_acces: true })).toBe("Payée · à valider");
    expect(libelleEtatSouscription({ etat: "PAYEE", ouvre_un_acces: false })).toBe("Payée");
    expect(libelleEtatSouscription({ etat: "ACTIVEE", ouvre_un_acces: true })).toBe("Validée · accès ouvert");
    expect(libelleEtatSouscription({ etat: "ABANDONNEE", ouvre_un_acces: true })).toMatch(/^Abandonnée/);
    expect(libelleEtatSouscription({ etat: "RESILIEE", ouvre_un_acces: true })).toBe("Résiliée");
  });
});

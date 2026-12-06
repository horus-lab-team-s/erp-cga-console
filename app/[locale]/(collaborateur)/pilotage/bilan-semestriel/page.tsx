import type { Metadata } from "next";
import { Cellule, EnteteTableau, EtatErreur, EtatVide, LigneTableau, Panneau, type Colonne } from "@/app/components/Tableau";
import { EcranReserve } from "@/app/components/coquille/EcranReserve";
import { EnteteTravail } from "@/app/components/coquille/EnteteTravail";
import { detient } from "@/app/lib/acces";
import { ErreurApi } from "@/app/lib/api";
import { dateCourte, TIRET } from "@/app/lib/formats";
import { lireLeBilanSemestriel, type BilanSemestriel } from "@/app/lib/pilotage";
import { exigerAcces } from "@/app/lib/session";
import { Link } from "@/i18n/navigation";

export const metadata: Metadata = { title: "Bilan semestriel · Plateforme CGA" };

/**
 * Le bilan semestriel des nouveaux clients, par secteur d'activité (6 décembre 2026).
 *
 * Compte rendu de réunion du 6 décembre 2026, point 8. Un nouveau client est une entreprise
 * entrée au cabinet dans les six mois (première adhésion, prise en charge ou création) ; son
 * secteur se lit dans son activité déclarée, par les mots du référentiel. Direction seule.
 */

const COLONNES: Colonne[] = [
  { cle: "entreprise", libelle: "Entreprise", largeur: "minmax(0, 1.6fr)" },
  { cle: "activite", libelle: "Activité déclarée", largeur: "minmax(0, 1.8fr)" },
  { cle: "forme", libelle: "Forme", largeur: "90px" },
  { cle: "regime", libelle: "Régime", largeur: "110px" },
  { cle: "ville", libelle: "Ville", largeur: "minmax(0, 0.9fr)" },
  { cle: "entree", libelle: "Entrée le", largeur: "104px" },
];

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function BilanSemestrielPage({ searchParams }: { searchParams: Promise<{ au?: string }> }) {
  const acces = await exigerAcces();
  if (!detient(acces, "LIRE_PILOTAGE")) {
    return <EcranReserve titre="Bilan semestriel" permission="LIRE_PILOTAGE" acces={acces} />;
  }
  const { au } = await searchParams;
  let bilan: BilanSemestriel | null = null;
  let erreur: string | null = null;
  try {
    bilan = await lireLeBilanSemestriel(au && DATE_ISO.test(au) ? au : undefined);
  } catch (cause) {
    erreur = cause instanceof ErreurApi ? cause.message : `Appel impossible : ${String(cause)}`;
  }
  return (
    <>
      <EnteteTravail miettes={[{ libelle: "Pilotage", href: "/pilotage" }, { libelle: "Bilan semestriel" }]} />
      <div className="page-travail">
        <div className="page-travail__titre">
          <h1>Bilan semestriel des nouveaux clients</h1>
          <p>
            {bilan
              ? `Du ${dateCourte(bilan.du)} au ${dateCourte(bilan.au)} · ${bilan.total} nouveau${bilan.total > 1 ? "x" : ""} client${bilan.total > 1 ? "s" : ""}`
              : "Les six derniers mois"}
          </p>
        </div>

        <form method="get" className="filtres" style={{ display: "flex", gap: 10, alignItems: "end", padding: "0 0 12px", flexWrap: "wrap" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, font: "400 12px/1.4 var(--police-texte)" }}>
            Fin de la période
            <input type="date" name="au" defaultValue={bilan?.au ?? ""} />
          </label>
          <button type="submit" className="action-secondaire">Afficher</button>
        </form>

        {erreur ? (
          <EtatErreur titre="Le bilan ne se lit pas" detail={erreur} />
        ) : !bilan || bilan.total === 0 ? (
          <Panneau titre="Nouveaux clients">
            <EtatVide titre="Aucun nouveau client sur la période" detail="Changez la fin de la période pour voir un autre semestre." />
          </Panneau>
        ) : (
          <>
            <Panneau titre="Répartition par secteur" aide={`Les secteurs se lisent dans l'activité déclarée (référentiel ${bilan.source_des_secteurs}). « Autres activités » signale une activité à classer.`}>
              <ul style={{ listStyle: "none", margin: 0, padding: "6px 16px 12px", display: "flex", flexWrap: "wrap", gap: "6px 18px", font: "400 13px/1.6 var(--police-texte)" }}>
                {bilan.secteurs.map((s) => (
                  <li key={s.secteur}>
                    <a href={`#secteur-${encodeURIComponent(s.secteur)}`}>{s.secteur}</a> : <strong>{s.nombre}</strong>{" "}
                    ({Math.round((s.nombre / bilan!.total) * 100)} %)
                  </li>
                ))}
              </ul>
            </Panneau>
            {bilan.secteurs.map((s) => (
              <Panneau key={s.secteur} id={`secteur-${encodeURIComponent(s.secteur)}`} titre={`${s.secteur} · ${s.nombre}`}>
                <EnteteTableau colonnes={COLONNES} />
                {s.clients.map((c, rang) => (
                  <LigneTableau key={c.niu} colonnes={COLONNES} ton={rang % 2 ? "alterne" : "normal"} hauteur="auto">
                    <Cellule gras titre={c.niu}>
                      <Link href={`/portefeuille/${c.niu}`}>{c.denomination}</Link>
                    </Cellule>
                    <Cellule>{c.activite ?? TIRET}</Cellule>
                    <Cellule>{c.forme_juridique}</Cellule>
                    <Cellule>{c.regime ?? TIRET}</Cellule>
                    <Cellule>{c.ville ?? TIRET}</Cellule>
                    <Cellule tabulaire couleur="var(--ink-500)">{dateCourte(c.entree_le)}</Cellule>
                  </LigneTableau>
                ))}
              </Panneau>
            ))}
          </>
        )}
      </div>
    </>
  );
}

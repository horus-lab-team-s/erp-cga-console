import type { Metadata } from "next";

import {
  Cellule,
  EnteteTableau,
  EtatVide,
  LigneTableau,
  Panneau,
  type Colonne,
} from "@/app/components/Tableau";
import { EnteteTravail } from "@/app/components/coquille/EnteteTravail";
import { BandeauDuFiltre, dossierFiltre } from "@/app/components/coquille/BandeauDuFiltre";
import { Admission, Resiliation } from "@/app/components/portefeuille/GestesDAdhesion";
import { InscriptionsEnAttente } from "@/app/components/portefeuille/InscriptionsEnAttente";
import { RegleDeDepassement } from "@/app/components/portefeuille/GestesDeReglement";
import { PastilleDeSituation } from "@/app/components/portefeuille/PastilleDeSituation";
import { lireLaRegleDeDepassement, lireLesSituations } from "@/app/lib/honoraires";
import { dateCourte, montantFcfa, TIRET } from "@/app/lib/formats";
import { aujourdhui, lireDossiers, lireInscriptionsEnAttente, type Dossier, libelleCentre } from "@/app/lib/portefeuille";
import { lireAnomaliesDuPortefeuille, type AnomalieIdentifiant } from "@/app/lib/fiche-dossier";
import { ErreurApi } from "@/app/lib/api";
import { Link } from "@/i18n/navigation";
import { EcranReserve } from "@/app/components/coquille/EcranReserve";
import { detient } from "@/app/lib/acces";
import { exigerAcces } from "@/app/lib/session";
import { Paginer } from "@/app/components/Paginer";

export const metadata: Metadata = { title: "Portefeuille · Plateforme CGA" };

/**
 * E-B01 · Le portefeuille du collaborateur.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * LA LISTE EST DÉJÀ RESTREINTE, ET L'ÉCRAN LE DIT
 *
 * Un comptable voit ses dossiers, pas ceux du cabinet. Ce n'est pas un filtre
 * d'affichage : la route elle-même ne rend que le périmètre de la session. Le
 * sous-titre l'annonce, sans quoi un collaborateur qui compte trois lignes
 * croirait à une panne.
 *
 * TOUT EST RÉSOLU À UNE DATE, ET LA DATE EST AFFICHÉE
 *
 * Le régime, le centre, l'assujettissement et l'adhésion ne sont pas des
 * attributs : ce sont des statuts datés. La colonne « au » n'est pas décorative —
 * c'est elle qui rend la ligne relisable, et qui empêche de croire qu'une
 * entreprise « est » au réel.
 *
 * ⚠️ L'ADHÉSION S'ADMET ET SE RÉSILIE ICI (pas 57)
 *
 * Pour qui détient `INSCRIRE_STATUT`, la colonne propose le seul geste que le
 * dossier admet, décidé sur les dates rendues par le backend : la fin déjà
 * inscrite et l'adhésion à venir. Voir `GestesDAdhesion.tsx`.
 *
 * ⚠️ LES IDENTIFIANTS DOUTEUX EN TÊTE, ET LA FICHE D'UN CLIC (pas 86)
 *
 * Un NIU ou un RCCM hors format se découvre ici, lors d'une revue, plutôt que le jour où
 * l'administration refuse une déclaration. Chaque dénomination mène à la fiche 360°.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const COLONNES: Colonne[] = [
  { cle: "denomination", libelle: "Dénomination", largeur: "minmax(0, 2fr)" },
  { cle: "niu", libelle: "NIU", largeur: "150px" },
  { cle: "forme", libelle: "Forme", largeur: "80px" },
  { cle: "regime", libelle: "Régime", largeur: "96px" },
  { cle: "centre", libelle: "Centre", largeur: "80px" },
  { cle: "tva", libelle: "TVA", largeur: "84px" },
  { cle: "adhesion", libelle: "Adhésion", largeur: "230px" },
  { cle: "exercice", libelle: "Exercice", largeur: "84px", aDroite: true },
];

export default async function Portefeuille({ searchParams }: { searchParams: Promise<{ dossier?: string }> }) {
  const acces = await exigerAcces();
  // ⚠️ Garde avant tout appel : sinon l'API rend 403 et le visiteur voit un 500.
  if (!detient(acces, "LIRE_DOSSIER")) {
    return <EcranReserve titre="Portefeuille" permission="LIRE_DOSSIER" acces={acces} />;
  }
  const jour = aujourdhui();
  const tous = await lireDossiers(jour);
  // 9 novembre 2026 : le dossier choisi au sélecteur filtre la liste.
  const choisi = dossierFiltre((await searchParams).dossier, tous);
  const dossiers = choisi ? [choisi] : tous;
  // Une anomalie illisible ne doit pas empêcher la liste : le panneau le dit.
  let anomalies: Awaited<ReturnType<typeof lireAnomaliesDuPortefeuille>> | string;
  try {
    anomalies = (await lireAnomaliesDuPortefeuille(jour)).filter((a) => !choisi || a.niu_entreprise === choisi.niu);
  } catch (erreur) {
    if (!(erreur instanceof ErreurApi)) throw erreur;
    anomalies = erreur.message;
  }
  const peutInscrire = detient(acces, "INSCRIRE_STATUT");
  // 16 octobre 2026 : les entreprises payées à inscrire ; une panne ne cache pas la liste.
  // 18 octobre 2026 : le responsable affecté au dossier commercial les inscrit aussi ; le
  // serveur ne lui rend que les dossiers qu'il suit.
  const voitLaFile = peutInscrire || detient(acces, "QUALIFIER_PROSPECT");
  const enAttente = voitLaFile ? await lireInscriptionsEnAttente().catch(() => []) : [];
  // 18 octobre 2026 : qui est en règle. Une panne ne cache pas la liste des dossiers.
  const situations = acces.interne
    ? await lireLesSituations()
        .then((liste) => liste.filter((s) => !choisi || s.situation.niu === choisi.niu))
        .catch(() => null)
    : null;
  const regle = detient(acces, "ACCORDER_FAVEURS") ? await lireLaRegleDeDepassement().catch(() => null) : null;
  const horsRegle = (situations ?? []).filter((s) => ["BLOQUE", "SOUS_GRACE", "EN_RETARD"].includes(s.situation.etat));

  return (
    <>
      <EnteteTravail miettes={[{ libelle: "Portefeuille" }]} />
      <div className="page-travail">
        <div className="page-travail__titre">
          <h1>Portefeuille</h1>
          <p>
            {tous.length} dossier{tous.length > 1 ? "s" : ""}
            {acces.dossiers === null
              ? ", vous couvrez tout le cabinet"
              : " affecté" + (tous.length > 1 ? "s" : "") + " à votre portefeuille"}
            {" · statuts résolus au "}
            {new Date(jour).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>

        {choisi && <BandeauDuFiltre denomination={choisi.denomination} chemin="/portefeuille" />}

        {typeof anomalies === "string" ? (
          <div className="avertissement-ecran avertissement-ecran--reserve" role="status">
            Le contrôle des identifiants ne se lit pas : {anomalies}
          </div>
        ) : (
          anomalies.length > 0 && <IdentifiantsDouteux anomalies={anomalies} />
        )}

        {enAttente.length > 0 && (
          <Panneau
            titre={`${enAttente.length} entreprise${enAttente.length > 1 ? "s" : ""} payée${enAttente.length > 1 ? "s" : ""} à inscrire`}
            aide="Le dossier commercial préremplit ce qu'il sait ; vérifiez l'identité fiscale sur pièces."
          >
            <InscriptionsEnAttente attente={enAttente} finDAnnee={`${jour.slice(0, 4)}-12-31`} />
          </Panneau>
        )}

        {(situations || regle) && (
          <Panneau
            titre={
              horsRegle.length === 0
                ? "Règlement des honoraires : tous en règle"
                : `Règlement des honoraires : ${horsRegle.length} dossier${horsRegle.length > 1 ? "s" : ""} hors règle`
            }
            aide={
              regle
                ? regle.d_office
                  ? "Règle d'office : un dossier en retard ne se traite plus. Fixez un dépassement toléré, ou accordez une grâce depuis la fiche du dossier."
                  : `Un retard de plus de ${regle.regle.delai_jours} jours arrête le traitement, sauf grâce. Après ${regle.regle.acces_client_mois ?? 3} mois d'impayé, l'espace du client se suspend ; le cabinet continue de traiter.`
                : "Un dossier bloqué se lit, reçoit ses pièces et se règle ; il ne se traite plus."
            }
          >
            <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
              {horsRegle.length > 0 && (
                <ul className="situations">
                  <Paginer commeElementDeListe>{horsRegle.map((s) => (
                    <li key={s.situation.niu}>
                      <PastilleDeSituation situation={s.situation} />
                      <Link href={`/portefeuille/${s.situation.niu}`}>{s.denomination}</Link>
                      <span>
                        {montantFcfa(s.situation.du)} dus
                        {s.situation.en_retard_depuis ? `, en retard depuis le ${dateCourte(s.situation.en_retard_depuis)}` : ""}
                        {s.situation.acces_client === "SUSPENDU" && s.situation.acces_suspendu_le
                          ? ` · espace client suspendu depuis le ${dateCourte(s.situation.acces_suspendu_le)}`
                          : s.situation.acces_client === "AVERTI" && s.situation.acces_suspendu_le
                            ? ` · espace client suspendu le ${dateCourte(s.situation.acces_suspendu_le)} sans règlement`
                            : ""}
                      </span>
                    </li>
                  ))}</Paginer>
                </ul>
              )}
              {regle && (
                <RegleDeDepassement
                  delai={regle.regle.delai_jours}
                  dOffice={regle.d_office}
                  accesClientMois={regle.regle.acces_client_mois}
                  preavisAccesJours={regle.regle.preavis_acces_jours}
                />
              )}
            </div>
          </Panneau>
        )}

        <Panneau
          titre="Dossiers suivis"
          aide="Régime, centre et assujettissement sont résolus à la date du jour. Ils ont pu être différents l'an dernier."
        >
          {dossiers.length === 0 ? (
            <EtatVide
              titre="Aucun dossier"
              detail="Aucun dossier ne vous est affecté. La direction répartit les portefeuilles depuis l'écran des habilitations."
            />
          ) : (
            <>
              <EnteteTableau colonnes={COLONNES} />
              {dossiers.map((dossier, rang) => (
                <Ligne
                  key={dossier.niu}
                  dossier={dossier}
                  rang={rang}
                  jour={jour}
                  peutInscrire={peutInscrire}
                />
              ))}
            </>
          )}
        </Panneau>
      </div>
    </>
  );
}

/**
 * ⚠️ LE CONSTAT TIENT EN UNE LIGNE, LE DÉTAIL SE DÉPLIE
 *
 * Rendu à plat, un identifiant par ligne, ce bloc occupait quatre-vingts lignes
 * sur un portefeuille ordinaire : la même société y revenait deux fois (NIU
 * puis RCCM) et le tableau des dossiers, qui est la raison d'être de l'écran,
 * partait hors de l'écran. On garde donc l'alerte — un NIU hors format se
 * découvre ici et pas le jour d'un rejet — mais on la ramène à ce qu'elle dit :
 * un compte, une gravité, et le détail à un clic.
 *
 * Le regroupement se fait par entreprise, et le repli est natif (`<details>`) :
 * pas de JavaScript, donc l'écran reste rendu côté serveur.
 */
function libelleDuChamp(champ: string) {
  // Le backend nomme aussi les identifiants des tiers : « tiers.FOU-001.niu ».
  // Écrit tel quel en majuscules, c'est du jargon de route.
  const tiers = /^tiers\.(.+)\.(\w+)$/.exec(champ);
  if (tiers) return `${tiers[2].toUpperCase()} du tiers ${tiers[1]}`;
  return champ.toUpperCase();
}

function IdentifiantsDouteux({ anomalies }: { anomalies: AnomalieIdentifiant[] }) {
  // Une société revient autant de fois qu'elle a de champs douteux. On la
  // rassemble : c'est l'entreprise qu'on va corriger, pas le champ.
  const parEntreprise = new Map<string, { denomination: string; champs: AnomalieIdentifiant[] }>();
  for (const anomalie of anomalies) {
    const groupe = parEntreprise.get(anomalie.niu_entreprise) ?? {
      denomination: anomalie.denomination,
      champs: [],
    };
    groupe.champs.push(anomalie);
    parEntreprise.set(anomalie.niu_entreprise, groupe);
  }
  const entreprises = [...parEntreprise.entries()];
  const bloquantes = anomalies.filter((a) => a.bloquante).length;

  return (
    // Court, le détail est déjà ouvert : replier trois lignes n'économise rien.
    <details className="anomalies" open={entreprises.length <= 3}>
      <summary className="anomalies__resume">
        <span className={"anomalies__pastille" + (bloquantes > 0 ? " anomalies__pastille--bloquante" : "")}>
          {anomalies.length}
        </span>
        <span className="anomalies__phrase">
          identifiant{anomalies.length > 1 ? "s" : ""} à vérifier sur {entreprises.length} entreprise
          {entreprises.length > 1 ? "s" : ""}
          {bloquantes > 0
            ? `, dont ${bloquantes} bloquant${bloquantes > 1 ? "s" : ""} pour une déclaration`
            : ", aucun bloquant"}
        </span>
        <span className="anomalies__bascule" aria-hidden="true" />
      </summary>
      <ul className="anomalies__liste">
        <Paginer commeElementDeListe>{entreprises.map(([niu, groupe]) => (
          <li key={niu} className="anomalies__entreprise">
            <Link className="anomalies__nom" href={`/portefeuille/${encodeURIComponent(niu)}`}>
              {groupe.denomination}
            </Link>
            <span className="anomalies__champs">
              {groupe.champs.map((a) => (
                <span
                  key={`${a.champ}-${a.motif}`}
                  className={"anomalies__champ" + (a.bloquante ? " anomalies__champ--bloquante" : "")}
                >
                  {/* La gravité ne tient pas à la couleur seule : le mot est écrit. */}
                  {/* ⚠️ Sans valeur, le motif du backend vaut déjà « absent » : répéter le
                      mot donnait « RCCM absent · absent ». Le motif suffit. */}
                  <b>{libelleDuChamp(a.champ)}</b> {a.valeur ? `« ${a.valeur} » · ` : ""}
                  {a.motif}
                  {a.bloquante ? " · bloquant" : ""}
                </span>
              ))}
            </span>
          </li>
        ))}</Paginer>
      </ul>
    </details>
  );
}

function Ligne({
  dossier,
  rang,
  jour,
  peutInscrire,
}: {
  dossier: Dossier;
  rang: number;
  jour: string;
  peutInscrire: boolean;
}) {
  return (
    <LigneTableau colonnes={COLONNES} ton={rang % 2 ? "alterne" : "normal"}>
      <Cellule gras titre={dossier.siege ?? undefined}>
        <Link href={`/portefeuille/${encodeURIComponent(dossier.niu)}`}>{dossier.denomination}</Link>
      </Cellule>
      <Cellule tabulaire couleur="var(--ink-500)">
        {dossier.niu}
      </Cellule>
      <Cellule couleur="var(--ink-500)">{dossier.forme_juridique}</Cellule>
      <Cellule>
        <Etiquette
          texte={dossier.regime === "REEL" ? "Réel" : "IGS"}
          accent={dossier.regime === "REEL"}
        />
      </Cellule>
      <Cellule couleur="var(--ink-500)">{libelleCentre(dossier.centre)}</Cellule>
      <Cellule couleur={dossier.assujettie_tva ? "var(--ink-900)" : "var(--ink-500)"}>
        {dossier.assujettie_tva ? "Assujettie" : "Non"}
      </Cellule>
      {/* ⚠️ « Non adhérente » n'est pas une anomalie : une entreprise peut être
          suivie par le cabinet sans avoir adhéré au centre agréé, et l'adhésion
          admet des trous — un adhérent part et revient. */}
      <Cellule couleur={dossier.adherente ? "var(--ink-900)" : "var(--ink-500)"}>
        <Adhesion dossier={dossier} jour={jour} peutInscrire={peutInscrire} />
      </Cellule>
      <Cellule aDroite tabulaire couleur="var(--ink-500)">
        {dossier.exercice_courant ?? TIRET}
      </Cellule>
    </LigneTableau>
  );
}

function Etiquette({ texte, accent }: { texte: string; accent: boolean }) {
  return (
    <span
      style={{
        padding: "2px 8px",
        borderRadius: "var(--rayon-pilule)",
        background: accent ? "var(--brand-indigo-100)" : "var(--surface-alt)",
        color: accent ? "var(--brand-indigo-700)" : "var(--ink-500)",
        border: accent ? "none" : "1px solid var(--line-200)",
        font: "600 10.5px/1.5 var(--police-texte)",
      }}
    >
      {texte}
    </span>
  );
}

/**
 * L'état de l'adhésion au jour, et le seul geste qu'il admet.
 *
 * ⚠️ L'ordre des tests suit les dates du backend, jamais une règle refaite ici :
 * une fin déjà inscrite ou une adhésion déjà à venir ne proposent rien.
 */
function Adhesion({
  dossier,
  jour,
  peutInscrire,
}: {
  dossier: Dossier;
  jour: string;
  peutInscrire: boolean;
}) {
  const detail = { display: "block", font: "400 11.5px/1.4 var(--police-texte)", color: "var(--ink-500)" };
  if (dossier.adherente) {
    return (
      <span style={{ display: "block" }}>
        En cours
        {dossier.numero_adhesion && <span style={detail}>{dossier.numero_adhesion}</span>}
        {dossier.adhesion_jusqu_au ? (
          <span style={detail}>plus adhérent le {dateCourte(dossier.adhesion_jusqu_au)}</span>
        ) : (
          peutInscrire && <Resiliation dossier={dossier.niu} />
        )}
        {/* ⚠️ Une réadhésion déjà inscrite se montre aussi sur un dossier encore
            adhérent : sinon « plus adhérent le 24/09 » se lit comme un départ, alors
            qu'un nouveau contrat prend le relais. Deux contrats jointifs restent
            deux contrats, et l'abattement CGA de l'exercice en dépend (section 53). */}
        {dossier.adhesion_a_venir && (
          <span style={detail}>nouvelle adhésion le {dateCourte(dossier.adhesion_a_venir)}</span>
        )}
      </span>
    );
  }
  if (dossier.adhesion_a_venir) {
    return (
      <span style={{ display: "block" }}>
        Non
        <span style={detail}>adhérent à compter du {dateCourte(dossier.adhesion_a_venir)}</span>
      </span>
    );
  }
  return (
    <span style={{ display: "block" }}>
      Non
      {peutInscrire && <Admission dossier={dossier.niu} aujourdhui={jour} />}
    </span>
  );
}

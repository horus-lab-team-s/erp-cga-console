import type { Metadata } from "next";

import {
  Abandon,
  Conversion,
  FranchirEtape,
  Identifiants,
  LienDeSuiviDeLaCliente,
  MarquerUnJalon,
  RecevoirPiece,
} from "@/app/components/creations/GestesCreation";
import { DocumentDeLaPiece } from "@/app/components/creation/DocumentDeLaPiece";
import { EnteteTravail } from "@/app/components/coquille/EnteteTravail";
import { EcranReserve } from "@/app/components/coquille/EcranReserve";
import { EtatErreur, Panneau } from "@/app/components/Tableau";
import { detient } from "@/app/lib/acces";
import { lireLeDocumentDeLaPiece } from "@/app/lib/actions-creations";
import { ErreurApi } from "@/app/lib/api";
import {
  LIBELLES_CANAL,
  LIBELLES_ETAPE,
  lireDossierCreation,
  lireLeLienDeSuivi,
  type FicheCreation,
  type LienDeSuivi,
} from "@/app/lib/creations";
import { dateCourte, TIRET } from "@/app/lib/formats";
import { exigerAcces } from "@/app/lib/session";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ reference: string }> }): Promise<Metadata> {
  const { reference } = await params;
  return { title: `Création ${reference} · Plateforme CGA` };
}

/**
 * E13 · La fiche d'un dossier de création (pas 82).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * AVANT CE PAS, LE PIPELINE SE LISAIT ET NE S'ACTIONNAIT PAS
 *
 * L'écran montrait les dossiers par étape ; aucun ne s'ouvrait, aucun n'avançait.
 * La mesure d'avancement du pas 80 plaçait E13 à 11 % : un geste sur neuf. La fiche
 * porte désormais les sept autres : franchir l'étape ouverte, marquer une pièce
 * reçue, porter les identifiants, abandonner, convertir.
 *
 * ⚠️ L'ORDRE DE LA FICHE SUIT LE TRAVAIL
 *
 * Ce qui bloque d'abord (les constats), puis le geste suivant (l'étape), puis ce qui
 * se complète au fil de l'eau (pièces, identifiants), puis l'histoire (les jalons).
 * ─────────────────────────────────────────────────────────────────────────────
 */
export default async function FicheCreationPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const acces = await exigerAcces();
  // 9 novembre 2026 : la direction lit la fiche (LIRE_PILOTAGE) ; les gestes et le lien de
  // suivi de la cliente restent au chargé des formalités, comme côté serveur.
  const mene = detient(acces, "SUIVRE_FORMALITE");
  if (!mene && !detient(acces, "LIRE_PILOTAGE")) {
    return <EcranReserve titre="Création d’entreprise" permission="SUIVRE_FORMALITE" acces={acces} />;
  }
  let fiche: FicheCreation | null = null;
  let erreur: string | null = null;
  try {
    fiche = await lireDossierCreation(reference);
  } catch (cause) {
    erreur = cause instanceof ErreurApi ? cause.message : String(cause);
  }
  // ⚠️ Tolérante : un lien qu'on ne peut pas relire ne doit pas emporter la
  // fiche entière. Le panneau disparaît, le reste du dossier s'ouvre.
  let lienDeSuivi: LienDeSuivi | null = null;
  if (fiche && mene) {
    try {
      lienDeSuivi = await lireLeLienDeSuivi(reference);
    } catch (cause) {
      if (!(cause instanceof ErreurApi)) throw cause;
    }
  }
  const miettes = [{ libelle: "Création d’entreprise", href: "/creation-entreprise" }, { libelle: reference }];
  if (!fiche) {
    return (
      <>
        <EnteteTravail miettes={miettes} />
        <div className="page-travail">
          <EtatErreur titre="Dossier introuvable" detail={erreur ?? ""} />
        </div>
      </>
    );
  }
  const { dossier } = fiche;
  const clos = dossier.etape === "CONVERTI" || dossier.etape === "ABANDONNE";
  const suivantes = fiche.etapes_ouvertes.filter((e) => e !== "ABANDONNE");
  const texte: React.CSSProperties = { margin: 0, font: "400 13px/1.6 var(--police-texte)" };
  const im = dossier.immatriculation;

  return (
    <>
      <EnteteTravail miettes={miettes} />
      <div className="page-travail">
        <div className="page-travail__titre">
          <h1>{dossier.denomination_souhaitee}</h1>
          <p>
            {dossier.forme_juridique} · {dossier.fondateur.prenom} {dossier.fondateur.nom} · {LIBELLES_ETAPE[dossier.etape]}
            {fiche.en_retard && " · délai du guichet dépassé"}
          </p>
        </div>

        {fiche.constats.length > 0 && (
          <Panneau titre="Ce qui bloque" aide="Diagnostic du jour">
            <ul style={{ margin: 0, padding: "10px 16px 10px 32px" }}>
              {fiche.constats.map((c) => (
                <li key={c.code} style={{ ...texte, color: c.bloquant ? "var(--danger)" : "var(--ink-700)" }}>
                  {c.message}
                </li>
              ))}
            </ul>
          </Panneau>
        )}

        {dossier.etape === "CONVERTI" && dossier.converti_en && (
          <Panneau titre="Converti">
            <p style={{ ...texte, padding: "10px 16px" }}>
              L&rsquo;entreprise est au portefeuille sous le NIU {dossier.converti_en} ·{" "}
              <Link href="/portefeuille">portefeuille</Link>
            </p>
          </Panneau>
        )}
        {dossier.etape === "ABANDONNE" && (
          <Panneau titre="Abandonné">
            <p style={{ ...texte, padding: "10px 16px" }}>{dossier.motif_abandon}</p>
          </Panneau>
        )}

        {!clos && mene && (
          <Panneau titre="Étape suivante" aide="Un cran à la fois ; l'abandon reste toujours ouvert">
            <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
              {dossier.etape === "LIVRAISON" ? (
                <Conversion reference={dossier.reference} />
              ) : (
                suivantes.map((e) => (
                  <FranchirEtape key={e} reference={dossier.reference} vers={e} libelle={LIBELLES_ETAPE[e]} />
                ))
              )}
              <Abandon reference={dossier.reference} />
            </div>
          </Panneau>
        )}

        {/* Lot 4 (9 novembre 2026) : les jalons qui ouvrent et ferment les délais. */}
        {(dossier.etape === "CONSTITUTION" ||
          dossier.etape === "LIVRAISON" ||
          dossier.statuts_transmis_le ||
          dossier.originaux_remis_le) && (
          <Panneau
            titre="Statuts et originaux"
            aide="Datés du jour. Les délais fixés par la direction courent de là ; un dépassement remonte dans « Retards »."
          >
            <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
              {dossier.statuts_transmis_le ? (
                <p style={texte}>Statuts transmis au client le {dateCourte(dossier.statuts_transmis_le)}.</p>
              ) : (
                mene && dossier.etape === "CONSTITUTION" && (
                  <MarquerUnJalon reference={dossier.reference} geste="statuts-transmis" libelle="Statuts transmis au client" />
                )
              )}
              {dossier.originaux_remis_le ? (
                <p style={texte}>Originaux remis au client le {dateCourte(dossier.originaux_remis_le)}.</p>
              ) : (
                mene && (dossier.etape === "LIVRAISON" || dossier.etape === "CONVERTI") && (
                  <MarquerUnJalon reference={dossier.reference} geste="originaux-remis" libelle="Originaux remis au client" />
                )
              )}
            </div>
          </Panneau>
        )}

        {lienDeSuivi && (
          <Panneau
            titre="Le lien de suivi de la cliente"
            aide="À lui redonner si elle a perdu le courriel d'ouverture"
          >
            <LienDeSuiviDeLaCliente lien={lienDeSuivi.lien} clos={lienDeSuivi.clos} />
          </Panneau>
        )}

        <Panneau titre="Pièces de constitution" aide="Une pièce inconnue réclamée par le guichet s'ajoute au dossier">
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {dossier.pieces.map((p) => (
              <li key={p.code} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "8px 16px", borderTop: "1px solid var(--line-100)" }}>
                <span style={{ ...texte, flex: 1, minWidth: 220 }}>
                  {p.libelle}
                  {!p.obligatoire && <span style={{ color: "var(--ink-500)" }}> (d&rsquo;usage)</span>}
                </span>
                {p.fournie_le ? (
                  <span style={{ display: "flex", flexDirection: "column", gap: 6, flexBasis: "100%" }}>
                    <span style={{ ...texte, color: "var(--success)" }}>
                      Reçue le {dateCourte(p.fournie_le)}
                      {p.canal && <span style={{ color: "var(--ink-500)" }}> · {LIBELLES_CANAL[p.canal]}</span>}
                      {p.versee_par && p.versee_par !== "cliente" && (
                        <span style={{ color: "var(--ink-500)" }}>
                          {" "}· versée par {p.versee_par === acces.compte ? "vous" : p.versee_par}
                        </span>
                      )}
                      {!p.empreinte && <span style={{ color: "var(--ink-500)" }}> · sans document</span>}
                    </span>
                    {p.empreinte && (
                      <DocumentDeLaPiece champs={{ reference: dossier.reference, code: p.code }} libelle={p.libelle} lire={lireLeDocumentDeLaPiece} />
                    )}
                    {!clos && mene && (
                      <details>
                        <summary style={{ ...texte, color: "var(--brand-indigo-700)", cursor: "pointer" }}>
                          {p.empreinte ? "Remplacer le document" : "Joindre le document"}
                        </summary>
                        <RecevoirPiece reference={dossier.reference} code={p.code} libelle={p.libelle} remplacer={Boolean(p.empreinte)} />
                      </details>
                    )}
                  </span>
                ) : clos || !mene ? (
                  <span style={{ ...texte, color: "var(--ink-500)" }}>Non reçue</span>
                ) : (
                  <RecevoirPiece reference={dossier.reference} code={p.code} libelle={p.libelle} />
                )}
              </li>
            ))}
          </ul>
          {/* 18 octobre 2026 : un document reçu par WhatsApp que la liste n'a pas prévu. */}
          {!clos && mene && (
            <details style={{ padding: "8px 16px", borderTop: "1px solid var(--line-100)" }}>
              <summary style={{ ...texte, color: "var(--brand-indigo-700)", cursor: "pointer" }}>Ajouter une pièce hors liste</summary>
              <div style={{ marginTop: 8 }}>
                <RecevoirPiece reference={dossier.reference} code="AUTRE" libelle="pièce hors liste" horsListe />
              </div>
            </details>
          )}
        </Panneau>

        <Panneau titre="Identifiants délivrés">
          <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={texte}>
              RCCM {im.rccm ?? TIRET}{im.rccm_obtenu_le && ` (${dateCourte(im.rccm_obtenu_le)})`} · NIU {im.niu ?? TIRET}
              {im.niu_obtenu_le && ` (${dateCourte(im.niu_obtenu_le)})`} · Patente {im.patente ?? TIRET} · CNPS {im.cnps ?? TIRET}
            </p>
            {!clos && mene && <Identifiants reference={dossier.reference} />}
            {/* 4 décembre 2026 (retours de recette) : le NIU et le RCCM se lisent sur le site de la
                DGI ; la capture de cette page, scannée ou photographiée, est jointe au dossier comme
                preuve de ce qui a été recopié. Elle rejoint les pièces, avec aperçu et téléchargement.
                Le bloc n'apparaît qu'une fois le RCCM ou le NIU saisi : avant, il n'y a rien à prouver,
                et il se confondait avec les pièces de constitution (rejeu du 4 décembre 2026). */}
            {!clos && mene && (im.rccm || im.niu) && (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <p style={{ ...texte, fontWeight: 600 }}>Justificatif de la DGI</p>
                <p style={{ ...texte, color: "var(--ink-500)", fontSize: 12 }}>
                  Scannez ou téléversez la capture de la page du site de la Direction générale des impôts qui affiche
                  le NIU et le RCCM. Une nouvelle capture remplace la précédente.
                </p>
                <RecevoirPiece
                  reference={dossier.reference}
                  code="CAPTURE_DGI"
                  libelle="Capture du site de la DGI (NIU et RCCM)"
                  remplacer={dossier.pieces.some((p) => p.code === "CAPTURE_DGI" && Boolean(p.empreinte))}
                  nommee
                  sansCanal
                />
              </div>
            )}
          </div>
        </Panneau>

        <Panneau titre="Jalons" aide="L'histoire du dossier : qui a franchi quoi, et quand">
          <ul style={{ margin: 0, padding: "10px 16px 10px 32px" }}>
            {dossier.jalons.map((j, rang) => (
              <li key={`${j.etape}-${rang}`} style={texte}>
                {dateCourte(j.survenu_le)} · {LIBELLES_ETAPE[j.etape]}
                {j.par && <span style={{ color: "var(--ink-500)" }}> · {j.par}</span>}
                {j.commentaire && <span style={{ color: "var(--ink-500)" }}> · {j.commentaire}</span>}
              </li>
            ))}
          </ul>
        </Panneau>
      </div>
    </>
  );
}

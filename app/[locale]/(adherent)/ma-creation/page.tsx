import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { DepotSurMaCreation } from "@/app/components/creation/DepotSurMaCreation";
import { DocumentDeLaPiece } from "@/app/components/creation/DocumentDeLaPiece";
import { FriseDeCreation } from "@/app/components/creation/FriseDeCreation";
import { detient, initiales } from "@/app/lib/acces";
import { lireMonDocument } from "@/app/lib/actions-ma-creation";
import { deconnexion } from "@/app/lib/actions-session";
import { ETAPES_DE_CREATION, positionDansLaCreation } from "@/app/lib/etapes-de-creation";
import { dateCourte, montantFcfa } from "@/app/lib/formats";
import {
  lireMesCreations,
  lireMesDocumentsDeCreation,
  type MesDocumentsDeCreation,
  type SuiviDeMaCreation,
} from "@/app/lib/ma-creation";
import { exigerAcces } from "@/app/lib/session";
import { Link, redirect } from "@/i18n/navigation";
import { jourDuFait } from "@/app/lib/heure-douala";

export const metadata: Metadata = {
  title: "Ma création · CGA Broad Range Consulting Group",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * L'espace de la cliente qui a payé la création de sa société.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * CE QUE LE CABINET A DEMANDÉ, LE 14 OCTOBRE 2026
 *
 * Un compte client ouvert au paiement, et une page de suivi « plus soft et plus
 * indicative ». Elle arrive ici après avoir choisi son mot de passe, et chaque
 * fois qu'elle se connecte tant que sa société n'existe pas.
 *
 * ⚠️ CE QU'ELLE LIT ICI EST CE QU'ELLE LIT PAR SON LIEN : la même réponse du
 * serveur, les mêmes étapes (`etapes-de-creation.ts`, en double dans la
 * vitrine). Le compte ne lui donne pas plus, il lui évite de chercher un
 * courriel.
 *
 * ⚠️ TROIS QUESTIONS, DANS CET ORDRE : où en est mon dossier, qu'attend-on de
 * moi, qu'ai-je déjà envoyé. La frise répond à la première sans un mot ; le
 * reste de la page ne parle que de ce qu'elle peut faire.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export default async function MaCreation() {
  const acces = await exigerAcces();
  if (!detient(acces, "SUIVRE_MA_CREATION")) {
    // Une adhérente sans création, ou un collaborateur égaré : chacun chez soi.
    redirect({ href: acces.interne ? "/tableau-de-bord" : "/mon-espace", locale: await getLocale() });
  }
  const [creations, documents] = await Promise.all([
    lireMesCreations(),
    // Sa proforma et son reçu : une panne ici ne doit pas lui cacher son suivi.
    lireMesDocumentsDeCreation().catch(() => [] as MesDocumentsDeCreation[]),
  ]);

  return (
    <main className="adherent">
      <header className="adherent__entete">
        <div className="adherent__identite">
          <span className="adherent__jeton" aria-hidden="true">
            {initiales(acces.nom_complet)}
          </span>
          <span>
            <strong className="adherent__nom">{acces.nom_complet}</strong>
            <span className="adherent__role">Ma création</span>
          </span>
        </div>
        <span className="adherent__actions">
          {/* Devenue adhérente, elle garde sa création et gagne son espace : les deux se rejoignent. */}
          {detient(acces, "LIRE_DOSSIER") && (
            <Link href="/mon-espace" className="adherent__quitter">
              Mon espace adhérent
            </Link>
          )}
          <form action={deconnexion}>
            <button type="submit" className="adherent__quitter">
              Se déconnecter
            </button>
          </form>
        </span>
      </header>

      {creations.length === 0 ? (
        <p className="adherent__vide">
          Votre dossier de création n&rsquo;est pas encore ouvert. Il s&rsquo;ouvre dès que votre règlement
          est constaté ; le cabinet vous écrit à ce moment-là.
        </p>
      ) : (
        creations.map((creation) => (
          <UneCreation
            key={creation.reference}
            creation={creation}
            documents={documents.find((d) => `CRE-${d.dossier}` === creation.reference)}
          />
        ))
      )}
    </main>
  );
}

function UneCreation({
  creation,
  documents,
}: {
  creation: SuiviDeMaCreation;
  documents: MesDocumentsDeCreation | undefined;
}) {
  const position = positionDansLaCreation(creation.etape, creation.identifiants.immatriculee);
  const etape = ETAPES_DE_CREATION[position.courante];
  // 9 novembre 2026 : l'entreprise n'existe pas encore. Ce qui se prépare avec le cabinet
  // (statuts signés, bail au nom de la société…) n'est pas compté comme « à fournir ».
  const plusTard = (p: { moment?: string }) =>
    p.moment === "CONSTITUTION" || p.moment === "IMMATRICULATION";
  const attendues = creation.pieces.filter((p) => p.obligatoire && !plusTard(p));
  const recues = attendues.filter((p) => p.fournie).length;
  const manquantes = creation.pieces.filter((p) => !p.fournie && !plusTard(p));
  const aConstituer = creation.pieces.filter((p) => !p.fournie && p.moment === "CONSTITUTION");
  // 9 novembre 2026 : l'immatriculation de l'entreprise et du personnel, après la création.
  const aImmatriculer = creation.pieces.filter((p) => !p.fournie && p.moment === "IMMATRICULATION");
  const fournies = creation.pieces.filter((p) => p.fournie);

  return (
    <section className="creation" aria-labelledby={`creation-${creation.reference}`}>
      <p className="creation__surtitre">Votre société en création · {creation.forme_juridique}</p>
      <h1 id={`creation-${creation.reference}`} className="creation__titre">
        {creation.denomination_souhaitee}
      </h1>

      {position.abandonnee ? (
        <p className="creation__encart">
          <strong>Ce dossier est clos.</strong> Contactez le cabinet si vous pensez qu&rsquo;il s&rsquo;agit
          d&rsquo;une erreur.
        </p>
      ) : (
        <>
          <FriseDeCreation position={position} />

          <div className="creation__encart">
            {position.terminee ? (
              <p>
                <strong>Votre société est créée.</strong> Toutes les étapes sont franchies.
              </p>
            ) : (
              <>
                <p className="creation__maintenant">
                  <span className="creation__etiquette">En ce moment</span>
                  {etape.cabinet}
                </p>
                <p className="creation__vous">
                  <span className="creation__etiquette">De votre côté</span>
                  {etape.vous ?? "Rien à faire pour l’instant. Le cabinet vous écrit à chaque étape franchie."}
                </p>
              </>
            )}
          </div>
        </>
      )}

      {creation.identifiants.immatriculee && (
        <div className="creation__bloc">
          <h2 className="creation__intertitre">Vos numéros</h2>
          <dl className="creation__numeros">
            {(
              [
                ["RCCM", creation.identifiants.rccm, creation.identifiants.rccm_obtenu_le],
                ["Numéro de contribuable", creation.identifiants.niu, creation.identifiants.niu_obtenu_le],
                ["Patente", creation.identifiants.patente, creation.identifiants.patente_obtenue_le],
                ["Numéro CNPS", creation.identifiants.cnps, creation.identifiants.cnps_obtenu_le],
              ] as const
            )
              .filter(([, numero]) => numero)
              .map(([libelle, numero, obtenu]) => (
                <div key={libelle}>
                  <dt>{libelle}</dt>
                  <dd className="tabulaire">
                    {numero}
                    {obtenu ? ` · obtenu le ${dateCourte(obtenu)}` : ""}
                  </dd>
                </div>
              ))}
          </dl>
          {/* 4 décembre 2026 (retours de recette) : la capture du site de la DGI que le cabinet a
              jointe, à garder avec ses numéros, même si elle perd ses courriels. */}
          {creation.pieces
            .filter((p) => p.code === "CAPTURE_DGI" && p.document)
            .map((p) => (
              // Un <div> et non un <p> : le composant du document contient lui-même un bloc, et un bloc
              // dans un paragraphe faisait échouer l'hydratation (erreur React 418, rejeu du 5 décembre 2026).
              <div key={p.code} className="creation__progression">
                Le justificatif de la DGI (capture du site affichant votre NIU et votre RCCM) :{" "}
                <DocumentDeLaPiece champs={{ reference: creation.reference, code: p.code }} libelle={p.libelle} lire={lireMonDocument} />
              </div>
            ))}
        </div>
      )}

      {attendues.length > 0 && (
        <div className="creation__bloc">
          <h2 className="creation__intertitre">Vos documents</h2>
          {/* ⚠️ Le compte ne retient que les pièces obligatoires : une pièce d'usage
              absente n'empêche pas le dépôt, et la compter ferait courir après un
              document dont personne n'a besoin. */}
          <p className="creation__progression">
            <strong>
              {recues} sur {attendues.length}
            </strong>{" "}
            documents à fournir maintenant reçus
          </p>
          <progress className="creation__jauge" max={attendues.length} value={recues}>
            {recues} sur {attendues.length}
          </progress>

          {!creation.clos && manquantes.length > 0 && (
            <ul className="creation__pieces">
              {manquantes.map((piece) => (
                <li key={piece.code} className="creation__piece">
                  <span>
                    {piece.libelle}
                    {!piece.obligatoire && <span className="creation__facultatif"> · facultatif</span>}
                  </span>
                  <DepotSurMaCreation reference={creation.reference} code={piece.code} libelle={piece.libelle} />
                </li>
              ))}
            </ul>
          )}

          {!creation.clos && aConstituer.length > 0 && (
            <>
              <h3 className="creation__intertitre">Avec le cabinet, pendant la constitution</h3>
              <p className="creation__progression">Elles se préparent avec le cabinet, une fois vos statuts prêts : statuts signés, bail au nom de la société, actes de constitution. Rien à faire pour l’instant ; si vous en avez déjà une (vos propres statuts, par exemple), vous pouvez la déposer.</p>
              <ul className="creation__pieces">
                {aConstituer.map((piece) => (
                  <li key={piece.code} className="creation__piece">
                    <span>{piece.libelle}</span>
                    <DepotSurMaCreation reference={creation.reference} code={piece.code} libelle={piece.libelle} />
                  </li>
                ))}
              </ul>
            </>
          )}

          {!creation.clos && aImmatriculer.length > 0 && (
            <>
              <h3 className="creation__intertitre">Pour l&rsquo;immatriculation, après la création</h3>
              <p className="creation__progression">Elles servent à immatriculer votre entreprise et votre personnel, une fois la société créée. Pour chaque employé, le cabinet vous demandera aussi ses pièces et ses coordonnées.</p>
              <ul className="creation__pieces">
                {aImmatriculer.map((piece) => (
                  <li key={piece.code} className="creation__piece">
                    <span>{piece.libelle}</span>
                    <DepotSurMaCreation reference={creation.reference} code={piece.code} libelle={piece.libelle} />
                  </li>
                ))}
              </ul>
            </>
          )}

          {fournies.length > 0 && (
            <details className="creation__recus">
              <summary>Déjà reçus ({fournies.length})</summary>
              <ul className="creation__pieces">
                {fournies.map((piece) => (
                  <li key={piece.code} className="creation__piece" data-recue="oui">
                    <span>{piece.libelle}</span>
                    <span className="creation__recu">
                      reçu{piece.fournie_le ? ` le ${dateCourte(piece.fournie_le)}` : ""}
                    </span>
                    {/* Ce qu'elle a envoyé, ou ce que le cabinet a versé pour elle : c'est son dossier. */}
                    {piece.document && (
                      <DocumentDeLaPiece champs={{ reference: creation.reference, code: piece.code }}
                        libelle={piece.libelle}
                        lire={lireMonDocument}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {/* 9 novembre 2026 : ce qu'elle a versé, et ce qui reste. Le reste n'existe qu'après
          l'échange : tant que la proforma n'est pas transmise, seuls les frais se lisent. */}
      {documents?.versements && (
        <div className="creation__bloc">
          <h2 className="creation__intertitre">Vos versements</h2>
          {documents.versements.total === null ? (
            <p className="creation__progression">
              {Number(documents.versements.frais_verses) > 0
                ? `Frais de dossier versés : ${montantFcfa(documents.versements.frais_verses)}. `
                : ""}
              Le montant de votre procédure vous sera proposé après l&rsquo;échange avec le cabinet ; les frais de
              dossier en seront déduits.
            </p>
          ) : (
            <dl className="creation__versements">
              <div>
                <dt>Total de la procédure</dt>
                <dd>{montantFcfa(documents.versements.total)}</dd>
              </div>
              {Number(documents.versements.frais_verses) > 0 && (
                <div>
                  <dt>dont frais de dossier versés</dt>
                  <dd>{montantFcfa(documents.versements.frais_verses)}</dd>
                </div>
              )}
              <div>
                <dt>Payé</dt>
                <dd>{montantFcfa(documents.versements.paye)}</dd>
              </div>
              <div>
                <dt>Reste à payer</dt>
                <dd>
                  <strong>
                    {documents.versements.solde ? "☑ Soldé" : montantFcfa(documents.versements.reste ?? "0")}
                  </strong>
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}

      {documents && (documents.proformas.length > 0 || documents.reglee) && (
        <div className="creation__bloc">
          <h2 className="creation__intertitre">Proforma et reçu</h2>
          {/* 15 octobre 2026 : sous session, sans le lien du courriel qui expire. */}
          <ul className="creation__pieces">
            {documents.proformas.map((p) => (
              <li key={`${p.numero}-${p.version}`} className="creation__piece" data-document="oui">
                <span>
                  Proforma {p.numero}
                  {p.version > 1 ? `, version ${p.version}` : ""} · {montantFcfa(p.total)}
                  <span className="creation__facultatif">
                    {" "}
                    · {p.etat === "ACCEPTEE" ? "acceptée" : `émise le ${dateCourte(jourDuFait(p.emise_le))}`}
                  </span>
                </span>
                <a href={`/api/ma-creation/proforma/${encodeURIComponent(p.numero)}`} target="_blank" rel="noopener">
                  Proforma (PDF)
                </a>
              </li>
            ))}
            {documents.reglee && (
              <li className="creation__piece" data-recue="oui" data-document="oui">
                <span>
                  Règlement constaté{documents.reglee_le ? ` le ${dateCourte(jourDuFait(documents.reglee_le))}` : ""}
                </span>
                <a href={`/api/ma-creation/recu/${encodeURIComponent(documents.dossier)}`} target="_blank" rel="noopener">
                  Reçu (PDF)
                </a>
              </li>
            )}
          </ul>
        </div>
      )}

      <p className="creation__note">
        Dossier ouvert le {dateCourte(creation.ouvert_le)}. Le cabinet vous écrit à chaque étape franchie ; vous
        n&rsquo;avez pas besoin de revenir vérifier.
      </p>
    </section>
  );
}

import type { Metadata } from "next";

import { libelleCentre } from "@/app/lib/portefeuille";
import { OngletsAdherent } from "@/app/components/adherent/OngletsAdherent";
import { SignalerUnChangement } from "@/app/components/adherent/SignalerUnChangement";
import { FicheDsf } from "@/app/components/FicheDsf";
import { detient } from "@/app/lib/acces";
import { lireMonEntreprise, type MonEntreprise } from "@/app/lib/espace-adherent";
import { lireLaFicheDsf } from "@/app/lib/fiche-dsf";
import type { VueDeLaFiche } from "@/app/lib/fiche-dsf-etats";
import { dateCourte } from "@/app/lib/formats";
import { monEntrepriseChoisie } from "@/app/lib/entreprise-choisie";
import { exigerAcces } from "@/app/lib/session";
import { DocumentsAEcheance } from "@/app/components/documents/DocumentsAEcheance";
import { lireLeCatalogueDesDocuments, lireLesDocumentsAEcheance } from "@/app/lib/documents-a-echeance";
import { Link } from "@/i18n/navigation";

export const metadata: Metadata = {
  title: "Mon entreprise · CGA Broad Range Consulting Group",
};

const ROLES: Record<string, string> = {
  CHARGE_CLIENTELE: "Votre chargé(e) de clientèle",
  COMPTABLE: "Votre comptable",
};

/**
 * Mon entreprise (pas 114, maquette « Espace adhérent CGA », vue E).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * LIRE, APPELER, SIGNALER ; JAMAIS MODIFIER
 *
 * La fiche vient rédigée par le backend (forme en toutes lettres, centre, régime expliqué et depuis
 * quand). L'interlocuteur est celui du dossier : « Appeler » n'apparaît que s'il a un numéro, et
 * « le cabinet » remplace un nom quand personne n'est désigné. « Signaler un changement » n'écrit
 * rien au dossier : le cabinet instruit (note 2 de la vue E), et les signalements récents restent
 * visibles pour que l'adhérent sache qu'ils sont arrivés.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export default async function PageMonEntreprise() {
  const acces = await exigerAcces();
  // Pas 116 : l'entreprise choisie, et non la première (voir `entreprise-choisie.ts`).
  const { principal } = await monEntrepriseChoisie(acces);
  if (!principal) {
    return (
      <main className="adherent">
        <p className="adherent__vide">
          Aucun dossier ne vous est rattaché. <Link href="/mon-espace">Retour à l&rsquo;accueil</Link>
        </p>
      </main>
    );
  }
  const fiche = await lireMonEntreprise(principal).catch(() => null);
  const ficheDsf = await lireLaFicheDsf(principal).catch(() => null);
  // Lot 4 (9 novembre 2026) : ses documents à échéance, qu'il peut renouveler lui-même.
  const [documentsAEcheance, catalogueDesDocuments] = await Promise.all([
    lireLesDocumentsAEcheance(principal).catch(() => null),
    lireLeCatalogueDesDocuments().catch(() => null),
  ]);
  return (
    <main className="adherent">
      <header className="adherent__entete">
        <h1 className="adherent__nom">Mon entreprise</h1>
        <Link href="/mon-espace" className="adherent__quitter">
          Accueil
        </Link>
      </header>
      {fiche === null ? (
        <section className="adherent__section">
          <h2 className="adherent__titre">Impossible d&rsquo;afficher la fiche de votre entreprise</h2>
          <p className="adherent__suite">
            <Link href="/mon-espace/entreprise">Réessayer</Link>
          </p>
        </section>
      ) : (
        <>
          <Fiche fiche={fiche} peutSignaler={detient(acces, "SIGNALER_UN_CHANGEMENT")} />
          {/* 11 novembre 2026 : l'attestation que l'adhérent présente à son centre des impôts. */}
          {fiche.adhesion_numero && (
            <section className="adherent__section" id="attestation-d-adhesion">
              <h2 className="adherent__titre">Votre attestation d&rsquo;adhésion</h2>
              <p className="adherent__texte">
                Elle atteste votre adhésion au Centre (n° {fiche.adhesion_numero}), à présenter à votre centre des impôts
                ou à un fournisseur.
              </p>
              <p className="adherent__suite">
                <a href={`/api/attestation-d-adhesion/${principal}`} download>
                  Télécharger mon attestation (PDF)
                </a>
              </p>
            </section>
          )}
          {documentsAEcheance && catalogueDesDocuments && (
            <section className="adherent__section" id="documents-a-echeance">
              <h2 className="adherent__titre">Vos documents à échéance</h2>
              <p className="adherent__texte">
                Vos attestations datées. Le cabinet et vous êtes prévenus avant qu&rsquo;elles expirent ; enregistrez
                ici la nouvelle quand vous l&rsquo;obtenez.
              </p>
              <DocumentsAEcheance
                niu={fiche.niu}
                documents={documentsAEcheance}
                catalogue={catalogueDesDocuments}
                peutEnregistrer={detient(acces, "RENSEIGNER_FICHE_DSF")}
              />
            </section>
          )}
          {ficheDsf && <SectionFicheDsf dossier={fiche.niu} vue={ficheDsf} peutRenseigner={detient(acces, "RENSEIGNER_FICHE_DSF")} />}
        </>
      )}
      <OngletsAdherent actif="entreprise" />
    </main>
  );
}

function Fiche({ fiche, peutSignaler }: { fiche: MonEntreprise; peutSignaler: boolean }) {
  const i = fiche.interlocuteur;
  return (
    <>
      <section className="adherent__section">
        <h2 className="adherent__titre">{fiche.denomination}</h2>
        <dl className="adherent__faits">
          <dt className="adherent__fait-libelle">Forme</dt>
          <dd className="adherent__fait-valeur">{fiche.forme}</dd>
          {fiche.activite && (
            <>
              <dt className="adherent__fait-libelle">Activité</dt>
              <dd className="adherent__fait-valeur">{fiche.activite}</dd>
            </>
          )}
          <dt className="adherent__fait-libelle">NIU</dt>
          <dd className="adherent__fait-valeur">{fiche.niu}</dd>
          <dt className="adherent__fait-libelle">RCCM</dt>
          <dd className="adherent__fait-valeur">{fiche.rccm ?? "non renseigné"}</dd>
          <dt className="adherent__fait-libelle">Adresse</dt>
          <dd className="adherent__fait-valeur">{fiche.siege ?? "non renseignée"}</dd>
          <dt className="adherent__fait-libelle">Impôts</dt>
          <dd className="adherent__fait-valeur">{libelleCentre(fiche.centre)}</dd>
          {fiche.dirigeants.map((d) => (
            <FaitDirigeant key={d.nom} nom={d.nom} qualite={d.qualite} />
          ))}
          {fiche.adhesion_numero && fiche.adherente_depuis && (
            <>
              <dt className="adherent__fait-libelle">Adhésion au CGA</dt>
              <dd className="adherent__fait-valeur">
                n° {fiche.adhesion_numero}, depuis le {dateCourte(fiche.adherente_depuis)}
              </dd>
            </>
          )}
        </dl>
      </section>

      <section className="adherent__section">
        <h2 className="adherent__titre">Votre régime fiscal</h2>
        <p className="adherent__texte">
          <strong>{fiche.regime.titre}</strong>, depuis le {dateCourte(fiche.regime.depuis)}
        </p>
        {fiche.regime.explication && <p className="adherent__texte">{fiche.regime.explication}</p>}
        {!fiche.explications_validees && fiche.regime.explication && (
          <p className="adherent__mention">Explication en cours de validation par le cabinet.</p>
        )}
      </section>

      <section className="adherent__section">
        <h2 className="adherent__titre">{i ? (ROLES[i.role] ?? "Votre interlocuteur") : "Votre interlocuteur"}</h2>
        {i ? (
          <>
            <p className="adherent__texte">
              <strong>{i.nom}</strong>
              {i.telephone ? ` · ${i.telephone}` : ""}
            </p>
            <p className="adherent__actions">
              {i.telephone && (
                <a className="adherent__bandeau-action" href={`tel:${i.telephone.replace(/\s/g, "")}`}>
                  Appeler
                </a>
              )}
              <a className="adherent__quitter" href={`mailto:${i.courriel}`}>
                Écrire
              </a>
            </p>
          </>
        ) : (
          <p className="adherent__vide">Le cabinet n&rsquo;a pas encore désigné votre interlocuteur : écrivez au cabinet.</p>
        )}
      </section>

      {peutSignaler && (
        <section className="adherent__section">
          <h2 className="adherent__titre">Signaler un changement</h2>
          <p className="adherent__texte">
            Adresse, gérant, activité, numéro de téléphone : le cabinet fait les démarches. Vous ne modifiez rien
            vous-même.
          </p>
          <SignalerUnChangement dossier={fiche.niu} natures={fiche.natures} />
          {fiche.signalements.length > 0 && (
            <ul className="adherent__liste" aria-label="Vos derniers signalements">
              {fiche.signalements.map((s) => (
                <li key={s.le}>
                  <strong>
                    {s.libelle} · reçu par le cabinet le {dateCourte(s.le)}
                  </strong>
                  <span>« {s.message} »</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

/**
 * 15 octobre 2026 : ce que la déclaration annuelle (DSF) demande sur l'entreprise et que le
 * cabinet ne peut pas deviner. Le client la renseigne, le cabinet la valide.
 */
function SectionFicheDsf({ dossier, vue, peutRenseigner }: { dossier: string; vue: VueDeLaFiche; peutRenseigner: boolean }) {
  return (
    <section className="adherent__section" id="fiche-dsf">
      <h2 className="adherent__titre">Fiche de votre déclaration annuelle (DSF)</h2>
      <p className="adherent__texte">
        La déclaration statistique et fiscale demande des informations sur votre entreprise que le cabinet ne connaît pas
        toujours : coordonnées, banque, signataire, codes d&rsquo;activité. Renseignez-les une fois, le cabinet les relit et
        les reprend chaque année.
      </p>
      <FicheDsf dossier={dossier} vue={vue} peutRenseigner={peutRenseigner} peutValider={false} cote="client" />
      <p className="adherent__suite">
        <Link href="/mon-espace/dsf">Les pièces de ma DSF et où elle en est</Link>
      </p>
    </section>
  );
}

function FaitDirigeant({ nom, qualite }: { nom: string; qualite: string }) {
  return (
    <>
      <dt className="adherent__fait-libelle">{qualite}</dt>
      <dd className="adherent__fait-valeur">{nom}</dd>
    </>
  );
}

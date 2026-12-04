"use client";

import { useActionState, useState } from "react";

import {
  abandonnerLeDossier,
  convertirLeDossier,
  fixerLaRegleDesDelais,
  franchirUneEtape,
  marquerUnJalon,
  ouvrirUnDossierDeCreation,
  porterLesIdentifiants,
  recevoirUnePiece,
} from "@/app/lib/actions-creations";
import { ETAT_ACTE_INITIAL, type EtatActe } from "@/app/lib/saisie";
import { ChampFichier } from "@/app/components/ChampFichier";
import { useActionAnnoncee } from "@/app/components/coquille/annonce";

/**
 * Les gestes du tunnel de création (pas 82).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * CE QUE L'ÉCRAN PROPOSE, ET POURQUOI IL NE PROPOSE QUE ÇA
 *
 * Les étapes affichées sont celles que le backend dit **ouvertes** depuis l'étape
 * courante (`etapes_ouvertes`) : un cran en avant, et l'abandon. Afficher toutes les
 * étapes et laisser le backend refuser apprendrait à cliquer au hasard.
 *
 * Deux gestes irréversibles portent une case : l'abandon (un dossier abandonné ne se
 * rouvre pas) et la conversion (elle fait entrer l'entreprise au portefeuille).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const note: React.CSSProperties = { margin: 0, font: "400 12px/1.5 var(--police-texte)", color: "var(--ink-500)" };
const champ: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: 3,
  padding: "5px 8px",
  border: "1px solid var(--line-200)",
  borderRadius: "var(--rayon-petit)",
  font: "400 13px/1.4 var(--police-texte)",
};
const etiquette: React.CSSProperties = { font: "600 12px/1.4 var(--police-texte)", color: "var(--ink-700)" };

function Retour({ etat }: { etat: EtatActe }) {
  if (etat.echec) return <span role="alert" style={{ ...note, color: "var(--danger)" }}>{etat.echec}</span>;
  if (etat.fait) return <span role="status" style={{ ...note, color: "var(--success)" }}>{etat.fait}</span>;
  return null;
}

export function OuvertureDossier({
  formes,
  checklists,
}: {
  formes: readonly string[];
  /** Les pièces à réunir par forme, lues au backend : le fondateur sait quoi préparer avant d'ouvrir. */
  checklists: Record<string, { code: string; libelle: string; obligatoire: boolean }[]>;
}) {
  const [etat, ouvrir, enCours] = useActionState(ouvrirUnDossierDeCreation, ETAT_ACTE_INITIAL);
  const [ouvert, setOuvert] = useState(false);
  const [forme, setForme] = useState(formes[0] ?? "SARL");
  if (!ouvert) {
    return (
      <div style={{ padding: "12px 16px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="bouton-discret" onClick={() => setOuvert(true)}>
          Ouvrir un dossier de création
        </button>
        <Retour etat={etat} />
      </div>
    );
  }
  const pieces = checklists[forme] ?? [];
  return (
    <form action={ouvrir} style={{ padding: "12px 16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
      <label style={etiquette}>Prénom du fondateur<input name="prenom" required style={champ} /></label>
      <label style={etiquette}>Nom<input name="nom" required style={champ} /></label>
      <label style={etiquette}>Courriel<input name="courriel" type="email" required style={champ} /></label>
      <label style={etiquette}>Téléphone<input name="telephone" required style={champ} placeholder="+237…" /></label>
      <label style={etiquette}>Pièce d&rsquo;identité<input name="piece_identite" style={champ} placeholder="CNI 1234567890" /></label>
      <label style={etiquette}>Dénomination souhaitée<input name="denomination" required style={champ} /></label>
      <label style={etiquette}>
        Forme juridique
        <select name="forme" value={forme} onChange={(e) => setForme(e.target.value)} style={champ}>
          {formes.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>
      <label style={etiquette}>Activité<input name="activite" required style={champ} /></label>
      <label style={etiquette}>Siège<input name="siege" required style={champ} placeholder="Douala, Akwa" /></label>
      <label style={etiquette}>Capital (FCFA)<input name="capital" inputMode="numeric" style={champ} /></label>
      <div style={{ gridColumn: "1 / -1" }}>
        <p style={{ ...etiquette, margin: "4px 0" }}>Pièces à réunir pour une {forme}</p>
        <ul style={{ margin: 0, paddingLeft: 18, font: "400 12.5px/1.6 var(--police-texte)" }}>
          {pieces.map((p) => (
            <li key={p.code}>
              {p.libelle}
              {!p.obligatoire && <span style={{ color: "var(--ink-500)" }}> (d&rsquo;usage)</span>}
            </li>
          ))}
        </ul>
      </div>
      <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="submit" className="bouton-discret" disabled={enCours}>
          {enCours ? "…" : "Ouvrir le dossier"}
        </button>
        <button type="button" className="bouton-discret" onClick={() => setOuvert(false)}>
          Fermer
        </button>
        <Retour etat={etat} />
      </div>
    </form>
  );
}

export function FranchirEtape({ reference, vers, libelle }: { reference: string; vers: string; libelle: string }) {
  const [etat, franchir, enCours] = useActionAnnoncee(franchirUneEtape, ETAT_ACTE_INITIAL);
  return (
    <form action={franchir} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="vers" value={vers} />
      <input name="commentaire" placeholder="Commentaire (facultatif)" style={{ ...champ, display: "inline-block", width: 220, marginTop: 0 }} />
      <button type="submit" className="bouton-discret" disabled={enCours}>
        {enCours ? "…" : `Passer à « ${libelle} »`}
      </button>
      <Retour etat={etat} />
    </form>
  );
}

/**
 * Marquer une pièce reçue, en joignant son document si on l'a.
 *
 * ⚠️ **LE FICHIER EST FACULTATIF, ET LE BOUTON LE DIT.** Une pièce vue au
 * guichet et rendue au client existe : exiger le document empêcherait de la
 * marquer reçue, et le dossier resterait bloqué pour une raison qui n'en est pas
 * une. Le libellé change selon qu'un fichier est choisi, pour que le
 * collaborateur sache ce qu'il s'apprête à enregistrer.
 */
export function RecevoirPiece({
  reference,
  code,
  libelle,
  remplacer = false,
  horsListe = false,
  nommee = false,
  sansCanal = false,
}: {
  reference: string;
  code: string;
  libelle: string;
  /** La pièce est déjà reçue : le geste remplace son document (« le cabinet vous dira si l'un d'eux doit être repris »). */
  remplacer?: boolean;
  /** 18 octobre 2026 : une pièce que la liste n'a pas prévue, que le collaborateur nomme. */
  horsListe?: boolean;
  /** 4 décembre 2026 : une pièce hors de la checklist mais au nom fixé par l'écran (la capture DGI). */
  nommee?: boolean;
  /** Le canal n'a pas de sens pour un document que le cabinet produit lui-même (une capture). */
  sansCanal?: boolean;
}) {
  const [etat, recevoir, enCours] = useActionAnnoncee(recevoirUnePiece, ETAT_ACTE_INITIAL);
  const [avecFichier, setAvecFichier] = useState(false);
  if (etat.fait) return <Retour etat={etat} />;
  return (
    <form action={recevoir} style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="code" value={code} />
      {nommee && <input type="hidden" name="libelle" value={libelle} />}
      {horsListe && (
        <input
          name="libelle"
          required
          maxLength={120}
          placeholder="Nom de la pièce (ex. plan de localisation)"
          aria-label="Nom de la pièce hors liste"
          style={{ ...champ, display: "inline-block", width: 260, marginTop: 0 }}
        />
      )}
      <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        {/* Le libellé de la pièce pour les lecteurs d'écran : sur une liste de
            neuf lignes, « Choisir un fichier » seul ne dit pas laquelle. */}
        <span className="visuellement-cache">Document de : {libelle}</span>
        <ChampFichier
          name="fichier"
          accept="image/jpeg,image/png,image/tiff,application/pdf"
          onChange={(e) => setAvecFichier(Boolean(e.target.files?.length))}
          style={{ font: "400 12px/1.4 var(--police-texte)", maxWidth: 190 }}
        />
      </label>
      {/* ⚠️ D'où vient la pièce (14 octobre 2026) : six mois plus tard, devant un document
          illisible, on sait s'il faut le redemander à la cliente ou le chercher dans une
          conversation. Les deux canaux de la cliente ne se déclarent pas à sa place. */}
      {!sansCanal && (
        <label style={{ display: "inline-flex", alignItems: "center", gap: 4, font: "400 12px/1.4 var(--police-texte)" }}>
          <span className="visuellement-cache">Reçue par</span>
          <select name="canal" defaultValue="WHATSAPP" aria-label={`Canal de réception : ${libelle}`} style={{ font: "400 12px/1.4 var(--police-texte)" }}>
            <option value="WHATSAPP">par WhatsApp</option>
            <option value="GUICHET">au guichet</option>
            <option value="COURRIEL">par courriel</option>
          </select>
        </label>
      )}
      <button type="submit" className="bouton-discret" disabled={enCours}>
        {enCours ? "…" : avecFichier ? (remplacer ? "Remplacer le document" : "Joindre et marquer reçue") : "Marquer reçue"}
      </button>
      <Retour etat={etat} />
    </form>
  );
}

export function Identifiants({ reference }: { reference: string }) {
  const [etat, porter, enCours] = useActionState(porterLesIdentifiants, ETAT_ACTE_INITIAL);
  // 21 novembre 2026 : un NIU à treize chiffres passait la saisie, puis le portefeuille le
  // marquait bloquant. Le serveur refuse désormais un format faux ; l'exemple le montre avant.
  const ligne = (nom: string, libelle: string, cleDate: string, exemple?: string) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: 8 }}>
      <label style={etiquette}>{libelle}<input name={nom} style={champ} placeholder={exemple} autoCapitalize="characters" /></label>
      <label style={etiquette}>Obtenu le<input type="date" name={cleDate} style={champ} /></label>
    </div>
  );
  return (
    <form action={porter} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input type="hidden" name="reference" value={reference} />
      {ligne("rccm", "RCCM", "rccm_obtenu_le", "RC/DLA/2026/B/9001")}
      {ligne("niu", "NIU", "niu_obtenu_le", "M112600090017R")}
      {ligne("patente", "Patente", "patente_obtenue_le")}
      {ligne("cnps", "N° CNPS", "cnps_obtenue_le")}
      <p style={note}>
        Chaque identifiant va avec sa date : elle mesure le délai tenu par le guichet. Le NIU (une lettre, douze
        chiffres, une lettre) et le RCCM se recopient tels qu&rsquo;ils figurent sur le document délivré : un format
        faux est refusé, car le NIU devient la clé du dossier au portefeuille.
      </p>
      <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="submit" className="bouton-discret" disabled={enCours}>
          {enCours ? "…" : "Enregistrer les identifiants"}
        </button>
        <Retour etat={etat} />
      </span>
    </form>
  );
}

export function Abandon({ reference }: { reference: string }) {
  const [etat, abandonner, enCours] = useActionAnnoncee(abandonnerLeDossier, ETAT_ACTE_INITIAL);
  const [ouvert, setOuvert] = useState(false);
  if (etat.fait) return <Retour etat={etat} />;
  if (!ouvert) {
    return (
      <button type="button" className="bouton-discret" onClick={() => setOuvert(true)}>
        Abandonner le dossier
      </button>
    );
  }
  return (
    <form action={abandonner} style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 460 }}>
      <input type="hidden" name="reference" value={reference} />
      <textarea name="motif" required minLength={10} rows={2} placeholder="Le fondateur renonce : financement non obtenu…" style={{ ...champ, resize: "vertical" }} />
      <label style={{ ...note, display: "flex", gap: 6 }}>
        <input type="checkbox" name="confirmation" value="oui" required />
        <span>Un dossier abandonné ne se rouvre pas. S&rsquo;il revient, on en ouvre un nouveau.</span>
      </label>
      <span style={{ display: "flex", gap: 6 }}>
        <button type="submit" className="bouton-discret" disabled={enCours}>{enCours ? "…" : "Abandonner"}</button>
        <button type="button" className="bouton-discret" onClick={() => setOuvert(false)}>Annuler</button>
      </span>
      <Retour etat={etat} />
    </form>
  );
}

export function Conversion({ reference }: { reference: string }) {
  const [etat, convertir, enCours] = useActionAnnoncee(convertirLeDossier, ETAT_ACTE_INITIAL);
  if (etat.fait) return <Retour etat={etat} />;
  return (
    <form action={convertir} style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }}>
      <input type="hidden" name="reference" value={reference} />
      <label style={etiquette}>
        Régime d&rsquo;entrée
        <select name="regime" required defaultValue="" style={champ}>
          <option value="" disabled>Choisir</option>
          <option value="IGS">Impôt général synthétique (IGS)</option>
          <option value="REEL">Réel</option>
        </select>
      </label>
      <p style={note}>
        Choisi, jamais déduit : une entreprise qui vient de naître n&rsquo;a aucun chiffre d&rsquo;affaires. Le fondateur
        peut opter pour le réel dès l&rsquo;origine s&rsquo;il facturera de la TVA.
      </p>
      <label style={etiquette}>
        Centre des impôts
        <select name="centre" required defaultValue="" style={champ}>
          <option value="" disabled>Choisir</option>
          <option value="CDI">Centre de fiscalité locale et des particuliers (CFLP)</option>
          <option value="CIME">Centre des impôts des moyennes entreprises (CIME)</option>
          <option value="DGE">Direction des grandes entreprises (DGE)</option>
        </select>
      </label>
      <label style={{ ...note, display: "flex", gap: 6 }}>
        <input type="checkbox" name="adherent" value="oui" defaultChecked />
        <span>Adhérente du centre de gestion agréé dès sa création</span>
      </label>
      <label style={{ ...note, display: "flex", gap: 6 }}>
        <input type="checkbox" name="confirmation" value="oui" required />
        <span>L&rsquo;entreprise entre au portefeuille, et le dossier de création se ferme.</span>
      </label>
      <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="submit" className="bouton-discret" disabled={enCours}>{enCours ? "…" : "Convertir en entreprise"}</button>
        <Retour etat={etat} />
      </span>
    </form>
  );
}

/**
 * Redonner à la cliente le lien de son suivi.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️ POURQUOI CE PANNEAU EXISTE : LE COURRIEL SE PERD.
 *
 * Le lien ne partait qu'une fois, à l'ouverture du dossier. Perdu, classé en
 * indésirable, adresse saisie de travers, cliente qui change de téléphone :
 * elle n'avait plus aucun moyen d'entrer, et **le collaborateur aucun moyen de
 * le lui rendre**. Le sceau n'apparaissait nulle part dans la console.
 *
 * Cas de tous les jours, pas cas limite.
 *
 * ⚠️ LE LIEN EST AFFICHÉ EN CLAIR, ET C'EST VOULU
 *
 * Contrairement à celui de la proforma, ce sceau est **réutilisable et sans
 * expiration** : il se recalcule de la référence, il vaut jusqu'à
 * l'immatriculation. Le cacher derrière un unique « copier » obligerait à
 * recharger la page quand le presse-papiers est refusé, ce qui arrive.
 *
 * ⚠️ RIEN N'EST ENVOYÉ D'ICI. Le collaborateur relit, puis choisit son canal :
 * courriel, WhatsApp, ou il le dicte. Envoyer d'un clic mêlerait deux gestes.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export function LienDeSuiviDeLaCliente({
  lien,
  clos,
}: {
  lien: string;
  /** Le dossier est clos : le lien ouvre encore, mais il n'y a plus rien à déposer. */
  clos: boolean;
}) {
  const [copie, setCopie] = useState(false);
  return (
    <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
      <p style={{ margin: 0, font: "400 13px/1.6 var(--police-texte)", color: "var(--ink-700)" }}>
        {clos
          ? "Ce dossier est clos. Le lien ouvre encore son suivi, mais il n’y a plus de pièce à déposer."
          : "Ce lien ouvre son suivi sans mot de passe et reste valable jusqu’à l’immatriculation. Il est personnel : elle ne doit pas le transférer."}
      </p>
      <code
        style={{
          font: "400 12px/1.5 var(--police-code, monospace)",
          color: "var(--ink-900)",
          background: "var(--surface-100)",
          padding: "8px 10px",
          borderRadius: 6,
          wordBreak: "break-all",
          userSelect: "all",
        }}
      >
        {lien}
      </code>
      <div>
        <button
          type="button"
          className="bouton-discret"
          onClick={() => {
            // ⚠️ Le presse-papiers peut être refusé (page non sécurisée, réglage
            // du navigateur) : le lien reste lisible et sélectionnable au-dessus.
            navigator.clipboard?.writeText(lien).then(
              () => setCopie(true),
              () => setCopie(false),
            );
          }}
        >
          {copie ? "Lien copié" : "Copier le lien"}
        </button>
      </div>
    </div>
  );
}


/** Lot 4 (9 novembre 2026) : « statuts transmis » ou « originaux remis », datés du jour. */
export function MarquerUnJalon({
  reference,
  geste,
  libelle,
}: {
  reference: string;
  geste: "statuts-transmis" | "originaux-remis";
  libelle: string;
}) {
  const [etat, marquer, enCours] = useActionAnnoncee(marquerUnJalon, ETAT_ACTE_INITIAL);
  return (
    <form action={marquer} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="geste" value={geste} />
      <button type="submit" className="bouton-discret" disabled={enCours}>
        {enCours ? "…" : libelle}
      </button>
      <Retour etat={etat} />
    </form>
  );
}

/**
 * Lot 4 : les délais de la création, fixés par le super administrateur. ⚠️ Aucun délai par
 * défaut : un délai vide n'est pas suivi, et rien ne se signale.
 */
export function RegleDesDelaisFormulaire({
  redaction,
  validation,
  retrait,
  parDefaut,
}: {
  redaction: number | null;
  validation: number | null;
  retrait: number | null;
  parDefaut: boolean;
}) {
  const [etat, fixer, enCours] = useActionState(fixerLaRegleDesDelais, ETAT_ACTE_INITIAL);
  return (
    <form action={fixer} className="versements__regle">
      <p className="versements__note">
        {parDefaut
          ? "Aucun délai fixé : rien n'est suivi ni signalé."
          : "Un délai vide n'est pas suivi. Les dépassements remontent dans « Retards »."}
      </p>
      <label>
        Rédaction des statuts par le cabinet (jours, depuis l&rsquo;étape « Constitution »)
        <input name="delai_redaction_statuts_jours" type="number" min={1} max={365} step={1} defaultValue={redaction ?? ""} />
      </label>
      <label>
        Validation et signature des statuts par le client (jours, depuis leur transmission)
        <input name="delai_validation_statuts_jours" type="number" min={1} max={365} step={1} defaultValue={validation ?? ""} />
      </label>
      <label>
        Retrait des originaux par le client (jours, depuis l&rsquo;étape « Remise »)
        <input name="delai_retrait_originaux_jours" type="number" min={1} max={730} step={1} defaultValue={retrait ?? ""} />
      </label>
      <label>
        Motif
        <input name="motif" minLength={10} maxLength={500} required />
      </label>
      <button type="submit" className="bouton-discret" disabled={enCours}>
        {enCours ? "…" : "Enregistrer les délais"}
      </button>
      <Retour etat={etat} />
    </form>
  );
}

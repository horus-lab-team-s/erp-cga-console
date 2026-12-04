/**
 * « À quoi sert cet écran ? » : une explication repliée, en tête d'un écran métier
 * (4 décembre 2026, retours de recette : « le chiffrage, c'est quoi son utilité ? »,
 * « les saisies, c'est quoi leur utilité ? »). Le guide donnait les étapes à suivre,
 * pas leur raison d'être ; la raison est désormais là où l'on agit.
 */
export function APropos({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <details style={{ padding: "8px 16px", borderBottom: "1px solid var(--line-100)" }}>
      <summary style={{ font: "600 13px/1.6 var(--police-texte)", color: "var(--brand-indigo-700)", cursor: "pointer" }}>
        {question}
      </summary>
      <div style={{ font: "400 13px/1.6 var(--police-texte)", color: "var(--ink-700)", marginTop: 6, textAlign: "justify" }}>
        {children}
      </div>
    </details>
  );
}

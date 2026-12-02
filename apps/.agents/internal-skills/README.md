# Agent-Only Internal Skills Vault (`.agents/internal-skills`)

Dieser Ordner ist die **exklusive kognitive Werkzeugkammer des Agenten** — unsichtbar im `/` Slash-Menü des Nutzers.

## Pflicht-Konvention für alle Skills hier drin

1. **Kein Nutzer-Menüeintrag:** Jede `SKILL.md` trägt im YAML-Frontmatter zwingend:
   ```yaml
   disable-slash-command: true
   user-invocable: false
   ```
   und **kein** `argument-hint`.
2. **Autonome Aktivierung:** Die `description` beschreibt ausschließlich, **wann der Agent von sich aus** vor oder während einer Aufgabe auf diesen internen Skill zugreift.
3. **Invarianten & Zero-Dep:** Jeder interne Skill besitzt einen `<!-- INVARIANT START/END -->`-Block und prüfbare Node-Skripte ohne Fremdpakete.

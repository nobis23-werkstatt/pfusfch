import { escapeHtml } from "../hqClient.mjs";

export function renderSessionsView(state) {
  const filtered = state.conversations.filter((c) => {
    const ann = c.annotations || {};
    if (state.sessionFilter === "running") return c.state?.runState === "RUN_STATE_RUNNING";
    if (state.sessionFilter === "pinned") return Boolean(ann.pinned || ann.starred);
    if (state.sessionFilter === "archived") return Boolean(ann.archived);
    return !ann.archived;
  });

  const selectedCount = state.selectedBatchIds.length;

  return `
    <div class="card">
      <div class="card-title">
        <span>📡 CONVERSATIONS (${filtered.length})</span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn-ghost" data-click="batch-archive-idle" title="Alle BEREIT/Idle Sessions archivieren">🧹 Idle→Archiv</button>
          <button type="button" class="btn-ghost" data-click="refresh-bridge">↻ Sync</button>
        </div>
      </div>

      <div class="chips-scroll">
        ${[
          ["all", "Alle Aktiven"],
          ["running", "✨ Fühlen"],
          ["pinned", "📌 Gepinnt / ★"],
          ["archived", "🗄️ Archiv"],
        ]
          .map(
            ([id, lbl]) => `
            <button type="button" class="chip ${state.sessionFilter === id ? "active" : ""}" data-sess-filter="${id}">
              ${lbl}
            </button>`
          )
          .join("")}
      </div>

      <div style="display:flex; gap:6px; margin-top:2px;">
        <input id="inp-brain-search" data-bind="brainSearchQuery" class="mono" placeholder="Brain-Artefakte durchsuchen..." value="${escapeHtml(state.brainSearchQuery)}" />
        <button type="button" class="btn-ghost" data-click="search-brain">🔍</button>
      </div>

      ${
        state.brainSearchHits.length > 0
          ? `<div class="log-stream" style="max-height:120px;">
               ${state.brainSearchHits
                 .map(
                   (h) => `
                   <div class="log-line" style="cursor:pointer;" data-open-artifact="${escapeHtml(h.conversationId)}::${escapeHtml(h.artifactName)}">
                     <strong>📄 ${escapeHtml(h.artifactName)}</strong> (${escapeHtml(h.conversationId.slice(0, 10))})<br/>
                     <span style="color:var(--text-muted);">${escapeHtml(h.snippet)}</span>
                   </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }

      ${
        selectedCount > 0
          ? `<div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; padding-top:4px; border-top:1px solid var(--border-subtle);">
               <span style="font-family:var(--font-mono); font-size:11px; color:var(--accent);">${selectedCount} gewählt:</span>
               <div style="display:flex; gap:6px;">
                 <button type="button" class="btn-ghost" data-batch-op="pin">📌 Pin</button>
                 <button type="button" class="btn-ghost" data-batch-op="star">⭐ Star</button>
                 <button type="button" class="btn-ghost" data-batch-op="archive">🗄️ Archiv</button>
                 <button type="button" class="btn-ghost" data-click="clear-batch">✕</button>
               </div>
             </div>`
          : ""
      }
    </div>

    ${
      state.openArtifactModal
        ? `<div class="card accent-card">
             <div class="card-title">
               <span>📄 ${escapeHtml(state.openArtifactModal.name)}</span>
               <button type="button" class="btn-ghost" data-click="close-artifact">✕ Schließen</button>
             </div>
             <pre class="log-stream" style="max-height:280px; white-space:pre-wrap;">${escapeHtml(state.openArtifactModal.content)}</pre>
           </div>`
        : ""
    }

    ${filtered
      .map((c) => {
        const ann = c.annotations || {};
        const title = ann.title || c.state?.summary || c.id;
        const isFeeling = c.state?.runState === "RUN_STATE_RUNNING";
        const isSelected = state.selectedConvId === c.id;
        const isBatchChecked = state.selectedBatchIds.includes(c.id);
        const tags = ann.tags || c.metadata?.tags || [];

        return `
        <div class="row-item ${isFeeling ? "running" : ""} ${ann.pinned ? "pinned" : ""}">
          <div class="row-top">
            <div style="display:flex; gap:8px; align-items:flex-start;">
              <button type="button" class="btn-ghost" style="padding:3px 7px;" data-batch-toggle="${escapeHtml(c.id)}">
                ${isBatchChecked ? "☑" : "☐"}
              </button>
              <div>
                <div class="row-title">${ann.pinned ? "📌 " : ""}${ann.starred ? "⭐ " : ""}${escapeHtml(title)}</div>
                <div class="row-meta">
                  <span>ID: ${escapeHtml(c.id.slice(0, 14))}</span>
                  ${tags.map((t) => `<span>#${escapeHtml(t)}</span>`).join("")}
                </div>
              </div>
            </div>
            <span class="badge ${isFeeling ? "running" : "idle"}">${isFeeling ? "✨ FÜHLEN" : "BEREIT"}</span>
          </div>

          ${c.state?.summary ? `<div style="font-size:11px; color:var(--text-muted);">${escapeHtml(c.state.summary)}</div>` : ""}

          <div style="display:flex; flex-wrap:wrap; gap:6px; padding-top:3px;">
            <button type="button" class="btn-ghost" data-inspect="${escapeHtml(c.id)}">
              ${isSelected ? "▲ Brain schließen" : "🧠 Brain / Logs"}
            </button>
            <button type="button" class="btn-ghost" data-pin="${escapeHtml(c.id)}">
              ${ann.pinned ? "Unpin" : "📌 Pin"}
            </button>
            <button type="button" class="btn-ghost" data-star="${escapeHtml(c.id)}">
              ${ann.starred ? "Unstar" : "⭐ Star"}
            </button>
            <button type="button" class="btn-ghost" data-archive="${escapeHtml(c.id)}">
              ${ann.archived ? "Unarchive" : "🗄️ Archiv"}
            </button>
            <button type="button" class="btn-danger" style="padding:5px 8px; font-size:10px;" data-delete="${escapeHtml(c.id)}">
              ${state.confirmDeleteId === c.id ? "⚠️ Endgültig löschen?" : "🗑️"}
            </button>
          </div>

          ${
            isSelected
              ? `
              <div style="margin-top:6px; display:flex; flex-direction:column; gap:6px;">
                <div style="font-family:var(--font-mono); font-size:10px; color:var(--accent);">O(1) TAIL TRANSCRIPT.JSONL</div>
                <div class="log-stream">
                  ${
                    state.transcriptEvents.length
                      ? state.transcriptEvents
                          .map(
                            (ev) => `
                            <div class="log-line">
                              <strong>[${escapeHtml(ev.role)}]</strong> ${escapeHtml(ev.preview)}
                            </div>`
                          )
                          .join("")
                      : `<div style="color:var(--text-muted);">Keine lokalen Transcript-Zeilen für diese ID gefunden.</div>`
                  }
                </div>
                ${
                  state.artifacts.length
                    ? `<div style="font-family:var(--font-mono); font-size:10px; color:var(--accent);">ARTEFAKTE (${state.artifacts.length} — antippen zum Vollbild-Lesen)</div>
                       ${state.artifacts
                         .map(
                           (a) => `<button type="button" class="chip" data-open-artifact="${escapeHtml(c.id)}::${escapeHtml(a.name)}">
                             📄 ${escapeHtml(a.name)} (${Math.round(((a.sizeBytes || 0) / 1024) * 10) / 10} KB)
                           </button>`
                         )
                         .join("")}`
                    : ""
                }
              </div>`
              : ""
          }
        </div>`;
      })
      .join("")}
  `;
}

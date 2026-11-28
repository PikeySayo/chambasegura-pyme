/* =========================================================
   ui.js · Helpers y renderizado del JSON que devuelve cada agente
   ========================================================= */

const UI = (() => {

    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

    const esc = (v) => String(v ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;");

    const ok = (v) => v !== null && v !== undefined && v !== "" &&
        !(Array.isArray(v) && v.length === 0);

    const dash = (v) => ok(v) ? esc(v) : '<span class="muted">—</span>';

    function toast(msg, tipo = "") {
        const el = document.createElement("div");
        el.className = "toast" + (tipo ? ` toast--${tipo}` : "");
        el.textContent = msg;
        $("#toasts").appendChild(el);
        setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 250); }, 4200);
    }

    function busy(btn, on) {
        btn.disabled = on;
        btn.classList.toggle("is-busy", on);
    }

    function estado(clave, cual) {
        const map = { empty: `#empty${clave}`, loading: `#loading${clave}`, result: `#out${clave}` };
        Object.entries(map).forEach(([k, sel]) => { $(sel).hidden = (k !== cual); });
    }

    function barras(obj, color = "var(--info)") {
        const pares = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
        if (!pares.length) return '<p class="prose muted">Sin datos registrados.</p>';
        const max = pares[0][1] || 1;
        return `<div class="bars">${pares.map(([k, v]) => `
      <div class="bar">
        <div class="bar__top"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>
        <div class="bar__track"><div class="bar__fill" style="width:${(v / max) * 100}%;background:${color}"></div></div>
      </div>`).join("")}</div>`;
    }

    function renderTalento(d, demo) {
        const cursos = (d.cursos_recomendados || []).map(c => `
      <div class="course">
        <div>
          <div class="course__name">${esc(c.nombre)}</div>
          <div class="course__plat">${esc(c.plataforma)}</div>
        </div>
        ${c.url ? `<a class="course__link" href="${esc(c.url)}" target="_blank" rel="noopener">Abrir curso ↗</a>` : ""}
      </div>`).join("") || '<p class="prose muted">Sin cursos sugeridos.</p>';

        $("#outTalento").innerHTML = `
      ${demo ? avisoDemo() : ""}

      <div class="block">
        <div class="block__title">📄 CV estandarizado</div>
        <p class="prose">${esc(d.resumen_experiencia)}</p>
        <dl class="kv" style="margin-top:.8rem">
          <dt>Puesto objetivo</dt><dd>${dash(d.puesto_objetivo)}</dd>
        </dl>
      </div>

      <div class="block">
        <div class="block__title">✅ Habilidades detectadas</div>
        <div class="chips">
          ${(d.habilidades_actuales || []).map(h => `<span class="chip chip--ok">${esc(h)}</span>`).join("")
            || '<span class="chip">Ninguna detectada</span>'}
        </div>
      </div>

      <div class="block">
        <div class="block__title">⚠️ Brechas frente al mercado</div>
        <div class="chips">
          ${(d.brechas || []).map(b => `<span class="chip chip--gap">${esc(b)}</span>`).join("")
            || '<span class="chip chip--ok">Sin brechas relevantes</span>'}
        </div>
      </div>

      <div class="block">
        <div class="block__title">🎓 Cursos gratuitos verificados</div>
        ${cursos}
      </div>`;

        estado("Talento", "result");
    }

    function renderPyme(d, demo) {
        const v = d.vacante || {};
        const r = d.riesgos_mtpe || {};
        const n = Number(r.accidentes_mortales_notificados ?? 0);

        let nivel, etiqueta, texto;
        if (n <= CONFIG.SEMAFORO.verde) { nivel = "v"; etiqueta = "Riesgo bajo"; texto = "Sin accidentes mortales notificados para este sector y alcance."; }
        else if (n <= CONFIG.SEMAFORO.ambar) { nivel = "a"; etiqueta = "Riesgo medio"; texto = "Hay notificaciones históricas. La inducción SST es obligatoria antes del primer turno."; }
        else { nivel = "r"; etiqueta = "Riesgo alto"; texto = "Sector con alta siniestralidad notificada. Refuerza controles y equipos de protección."; }

        const pct = r.total_nacional_sector
            ? ((n / r.total_nacional_sector) * 100).toFixed(1) + "%"
            : "—";

        const guia = (d.guia_induccion || "").split("\n").filter(Boolean)
            .map(l => `<li>${esc(l.replace(/^\s*\d+[\.\)]\s*/, ""))}</li>`).join("");

        $("#outPyme").innerHTML = `
      ${demo ? avisoDemo() : ""}

      <div class="block">
        <div class="block__title">📋 Ficha de vacante formal</div>
        <dl class="kv">
          <dt>Puesto</dt><dd><strong>${dash(v.puesto)}</strong></dd>
          <dt>Actividad oficial</dt><dd>${dash(v.actividad_oficial)}</dd>
          <dt>Distrito</dt><dd>${dash(v.distrito)}</dd>
          <dt>Región</dt><dd>${dash(v.region)}</dd>
          <dt>N.º trabajadores</dt><dd>${dash(v.n_trabajadores)}</dd>
        </dl>
        <div class="chips" style="margin-top:.8rem">
          ${(v.requisitos || []).map(x => `<span class="chip chip--info">${esc(x)}</span>`).join("")
            || '<span class="chip">Sin requisitos declarados</span>'}
        </div>
        ${ok(v.observaciones) ? `<p class="note" style="margin-top:.8rem">${esc(v.observaciones)}</p>` : ""}
      </div>

      <div class="block">
        <div class="block__title">🚦 Semáforo SST · ${esc(r.alcance || "Nacional")}</div>
        <div class="semaforo">
          <div class="semaforo__lamp">
            <span class="lamp lamp--r ${nivel === "r" ? "on" : ""}"></span>
            <span class="lamp lamp--a ${nivel === "a" ? "on" : ""}"></span>
            <span class="lamp lamp--v ${nivel === "v" ? "on" : ""}"></span>
          </div>
          <div class="semaforo__txt">
            <strong>${etiqueta}</strong>
            <span>${texto}</span>
          </div>
        </div>

        <div class="stats" style="margin-top:.8rem">
          <div class="stat ${nivel === "r" ? "stat--danger" : nivel === "a" ? "stat--warn" : ""}">
            <div class="stat__n">${esc(n)}</div>
            <div class="stat__l">Mortales en ${esc(r.alcance || "la región")}</div>
          </div>
          <div class="stat stat--info">
            <div class="stat__n">${dash(r.total_nacional_sector)}</div>
            <div class="stat__l">Total nacional del sector</div>
          </div>
          <div class="stat">
            <div class="stat__n">${pct}</div>
            <div class="stat__l">Peso de la región</div>
          </div>
        </div>
      </div>

      <div class="block">
        <div class="block__title">💥 Principales formas de accidente</div>
        ${barras(r.principales_formas_accidente, "var(--danger)")}
      </div>

      <div class="block">
        <div class="block__title">🔧 Principales agentes causantes</div>
        ${barras(r.principales_agentes_causantes, "var(--warn)")}
      </div>

      ${guia ? `
      <div class="block">
        <div class="block__title">🦺 Guía de inducción sugerida</div>
        <ol class="list">${guia}</ol>
      </div>` : ""}

      ${ok(r.nota_metodologica) ? `<p class="note">${esc(r.nota_metodologica)}</p>` : ""}`;

        estado("Pyme", "result");
    }

    function renderMatch(d, demo) {
        const p = Number(d.porcentaje_match ?? 0);
        const veredicto = p >= 80 ? "Match alto · listo para entrevista"
            : p >= 60 ? "Match bueno · con brechas cubribles"
                : p >= 40 ? "Match parcial · requiere capacitación"
                    : "Match bajo · revisar otra vacante";

        $("#outMatch").innerHTML = `
      ${demo ? avisoDemo() : ""}

      <div class="block">
        <div class="matchtop">
          <div class="ring" style="--p:${p}">
            <div class="ring__hole">
              <div>
                <div class="ring__n">${p}%</div>
                <div class="ring__l">Match</div>
              </div>
            </div>
          </div>
          <div style="flex:1;min-width:220px">
            <h3 style="font-size:1.05rem;margin-bottom:.5rem">${esc(veredicto)}</h3>
            <div class="block__title" style="margin-bottom:.4rem">Habilidades coincidentes</div>
            <div class="chips" style="margin-bottom:.8rem">
              ${(d.habilidades_coincidentes || []).map(h => `<span class="chip chip--ok">${esc(h)}</span>`).join("")
            || '<span class="chip">Ninguna</span>'}
            </div>
            <div class="block__title" style="margin-bottom:.4rem">Brechas detectadas</div>
            <div class="chips">
              ${(d.brechas_detectadas || []).map(b => `<span class="chip chip--gap">${esc(b)}</span>`).join("")
            || '<span class="chip">Sin brechas</span>'}
            </div>
          </div>
        </div>
      </div>

      <div class="block">
        <div class="block__title">📦 Paquete de contratación</div>
        <div class="deliver">
          <div class="deliver__box" id="paqueteTexto">${esc(d.paquete_contratacion)}</div>
          <div class="actions" style="margin-top:0">
            <button class="btn btn--ghost" type="button" id="btnCopiar">Copiar texto</button>
            <button class="btn btn--ghost" type="button" id="btnDescargar">Descargar .txt</button>
            <button class="btn btn--primary" type="button" id="btnGemini">Abrir Agente en Gemini Enterprise ↗</button>
          </div>
          <p class="note">App conectada: <code>${esc(CONFIG.GEMINI_APP_ID)}</code> · el envío final a Drive/Correo se ejecuta desde el agente.</p>
        </div>
      </div>`;

        estado("Match", "result");
        cablearAccionesEntrega(d);
    }

    function cablearAccionesEntrega(d) {
        $("#btnCopiar")?.addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(d.paquete_contratacion); toast("Paquete copiado al portapapeles.", "ok"); }
            catch { toast("Tu navegador bloqueó el portapapeles. Selecciona y copia manualmente.", "warn"); }
        });

        $("#btnDescargar")?.addEventListener("click", () => {
            const blob = new Blob([d.paquete_contratacion], { type: "text/plain;charset=utf-8" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "paquete-contratacion.txt";
            a.click();
            URL.revokeObjectURL(a.href);
            toast("Archivo descargado.", "ok");
        });

        $("#btnGemini")?.addEventListener("click", () => {
            window.open(CONFIG.GEMINI_ENTERPRISE_URL, "_blank", "noopener");
        });
    }

    const avisoDemo = () => `
    <div class="toast toast--warn" style="position:static;animation:none;max-width:none">
    Modo demo: el backend no respondió, estás viendo datos de ejemplo del contrato JSON.
    </div>`;

    return { $, $$, esc, toast, busy, estado, renderTalento, renderPyme, renderMatch };
})();
